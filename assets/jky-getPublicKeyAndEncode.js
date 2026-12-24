import { requestGet } from '@jky/utilities';

/**
 * 公钥获取 + RSA 加密（jky-getPublicKeyAndEncode）
 *
 * 两步：
 *   1. getPublicKey(email, method) —— GET /account/msgAction/getPublickey?email=&method=
 *   2. encodeByPublicKey(value, publicKey) —— 用拿到的公钥把明文加密成 base64 密文
 * 合起来用 getPublicKeyAndEncode(value, email, method)。
 *
 * 加密用的是 PKCS#1 v1.5 填充，与后端 Java 的 RSA/ECB/PKCS1Padding、
 * 前端 jsencrypt 的默认行为一致。浏览器原生 WebCrypto 只支持 RSA-OAEP，
 * 不支持 v1.5，所以这里用 BigInt 做模幂运算自己实现，不引第三方库。
 */

/** @constant {string} 公钥接口路径，base url 取 window.pageInfo.api */
const PublicKeyPath = '/account/msgAction/getPublickey';

/**
 * @namespace PublicKeyMethods
 * @description 公钥接口的 method 取值，接口按它区分场景。
 */
export const PublicKeyMethods = {
  login: 'login'
};

/**
 * 取公钥。
 *
 * @param {string} email - 当前填写的邮箱。
 * @param {string} [method] - 场景，默认登录（PublicKeyMethods.login）。
 * @returns {Promise<string>} 公钥（PEM 或 base64 的 DER）；取不到返回空字符串。
 */
export async function getPublicKey(email, method = PublicKeyMethods.login) {
  let result;

  try {
    result = await requestGet(PublicKeyPath, { email, method });
  } catch (error) {
    return '';
  }

  if (result?.code !== 200) {
    return '';
  }

  // 公钥字段固定是 data.publickey
  const publicKey = typeof result?.data?.publickey === 'string' ? result.data.publickey.trim() : '';
  if (!publicKey) console.warn('[jky-rsa] 公钥为空', result);
  return publicKey;
}

/**
 * 用公钥做 RSA（PKCS#1 v1.5）加密。
 *
 * @param {string} value - 明文，按 UTF-8 编码。
 * @param {string} publicKey - getPublicKey 返回的公钥。
 * @returns {string} base64 密文。
 * @throws {Error} 公钥解析失败或明文过长时抛错。
 */
export function encodeByPublicKey(value, publicKey) {
  const { modulus, exponent } = parsePublicKey(publicKey);
  const size = byteLength(modulus);
  const message = new TextEncoder().encode(String(value ?? ''));
  // v1.5 要求 PS 至少 8 字节，加上 0x00 0x02 前缀和 0x00 分隔符，明文上限就是 size - 11
  if (message.length > size - 11) {
    throw new Error(`[jky-rsa] 明文过长：${message.length} 字节，上限 ${size - 11} 字节`);
  }

  const encoded = pkcs1Pad(message, size);
  const cipher = modPow(bytesToBigInt(encoded), exponent, modulus);
  return bytesToBase64(bigIntToBytes(cipher, size));
}

/**
 * 取公钥并加密：两步合一，登录/注册这类一次性场景直接用这个。
 *
 * @param {string} value - 明文。
 * @param {string} email - 邮箱。
 * @param {string} [method] - 场景，默认登录。
 * @returns {Promise<string>} base64 密文。
 * @throws {Error} 取不到公钥、公钥格式不对或明文过长时抛错。
 */
export async function getPublicKeyAndEncode(value, email, method = PublicKeyMethods.login) {
  const publicKey = await getPublicKey(email, method);
  if (!publicKey) throw new Error('[jky-rsa] 公钥为空，无法加密');
  return encodeByPublicKey(value, publicKey);
}

/**
 * 解析公钥，取模数 n 与公钥指数 e。
 *
 * 兼容两种常见格式，都是 base64 编码的 DER：
 *   PKCS#1 —— SEQUENCE { n INTEGER, e INTEGER }（PEM 头为 RSA PUBLIC KEY）
 *   SPKI   —— SEQUENCE { AlgorithmIdentifier, BIT STRING { 内层是上面的 PKCS#1 } }
 *   （PEM 头为 PUBLIC KEY）
 *
 * @param {string} publicKey - 公钥，可带 PEM 头。
 * @returns {{ modulus: bigint, exponent: bigint }}
 * @throws {Error} 结构解析不出来时抛错。
 */
function parsePublicKey(publicKey) {
  const bytes = base64ToBytes(stripPemHeaders(publicKey));
  const outer = readDerElement(bytes, 0);
  if (outer.tag !== DerTags.sequence) throw new Error('[jky-rsa] 公钥格式错误：不是 DER SEQUENCE');

  let rsaBlock = outer;
  const first = readDerElement(bytes, outer.start);

  // 第一个元素是 SEQUENCE 说明是 SPKI（算法标识），真正的 RSA 公钥在后面的 BIT STRING 里
  if (first.tag === DerTags.sequence) {
    const bitString = readDerElement(bytes, first.next);
    if (bitString.tag !== DerTags.bitString) throw new Error('[jky-rsa] 公钥格式错误：缺少 BIT STRING');
    // BIT STRING 第一个字节是「未使用位数」，跳过
    rsaBlock = readDerElement(bytes, bitString.start + 1);
  }

  const modulusElement = readDerElement(bytes, rsaBlock.start);
  const exponentElement = readDerElement(bytes, modulusElement.next);
  if (modulusElement.tag !== DerTags.integer || exponentElement.tag !== DerTags.integer) {
    throw new Error('[jky-rsa] 公钥格式错误：模数/指数不是 INTEGER');
  }

  return {
    modulus: bytesToBigInt(bytes.subarray(modulusElement.start, modulusElement.end)),
    exponent: bytesToBigInt(bytes.subarray(exponentElement.start, exponentElement.end))
  };
}

/** @namespace DerTags @description DER 里用到的标签 */
const DerTags = { sequence: 0x30, integer: 0x02, bitString: 0x03 };

/**
 * 读一个 DER 元素（TLV），返回内容区间与下一个元素的起点。
 *
 * @param {Uint8Array} bytes
 * @param {number} offset
 * @returns {{ tag: number, start: number, end: number, next: number }}
 */
function readDerElement(bytes, offset) {
  const tag = bytes[offset];
  const lengthByte = bytes[offset + 1];
  let cursor = offset + 2;
  let length = 0;

  if (lengthByte & 0x80) {
    const count = lengthByte & 0x7f;
    for (let index = 0; index < count; index += 1) length = length * 256 + bytes[cursor + index];
    cursor += count;
  } else {
    length = lengthByte;
  }

  return { tag, start: cursor, end: cursor + length, next: cursor + length };
}

/**
 * 去掉 PEM 的头部/尾部与换行，只留 base64。
 *
 * @param {string} publicKey
 * @returns {string}
 */
function stripPemHeaders(publicKey) {
  return String(publicKey ?? '')
    .split('\n')
    .filter((line) => !line.includes('-----'))
    .join('')
    .replace(/\s+/g, '');
}

/**
 * base64 → 字节数组。
 * @param {string} base64
 * @returns {Uint8Array}
 */
function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/**
 * 字节数组 → base64。
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function bytesToBase64(bytes) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index]);
  return btoa(binary);
}

/**
 * 字节数组（大端）→ BigInt。
 * @param {Uint8Array} bytes
 * @returns {bigint}
 */
function bytesToBigInt(bytes) {
  let value = 0n;
  for (let index = 0; index < bytes.length; index += 1) value = (value << 8n) | BigInt(bytes[index]);
  return value;
}

/**
 * BigInt → 定长字节数组（大端），长度不足在高位补 0。
 * @param {bigint} value
 * @param {number} size
 * @returns {Uint8Array}
 */
function bigIntToBytes(value, size) {
  const bytes = new Uint8Array(size);
  let rest = value;
  for (let index = size - 1; index >= 0; index -= 1) {
    bytes[index] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return bytes;
}

/**
 * BigInt 的字节长度（模数的字节数 = 密钥长度）。
 * @param {bigint} value
 * @returns {number}
 */
function byteLength(value) {
  return Math.ceil(value.toString(2).length / 8);
}

/**
 * PKCS#1 v1.5 加密填充：EM = 0x00 || 0x02 || PS(随机非零) || 0x00 || M
 *
 * @param {Uint8Array} message - 明文字节。
 * @param {number} size - 模数字节长度。
 * @returns {Uint8Array} 长度等于 size 的填充块。
 */
function pkcs1Pad(message, size) {
  const block = new Uint8Array(size);
  const paddingLength = size - message.length - 3;
  const random = randomNonZeroBytes(paddingLength);

  block[0] = 0x00;
  block[1] = 0x02;
  block.set(random, 2);
  block[2 + paddingLength] = 0x00;
  block.set(message, 3 + paddingLength);

  return block;
}

/**
 * 取指定长度的随机非零字节。抽到 0 就丢弃重抽（拒绝采样），避免填充字节分布偏斜。
 *
 * @param {number} length
 * @returns {Uint8Array}
 */
function randomNonZeroBytes(length) {
  const bytes = new Uint8Array(length);
  const chunk = new Uint8Array(length);
  let filled = 0;

  while (filled < length) {
    crypto.getRandomValues(chunk);
    for (let index = 0; index < chunk.length && filled < length; index += 1) {
      if (chunk[index] === 0) continue;
      bytes[filled] = chunk[index];
      filled += 1;
    }
  }

  return bytes;
}

/**
 * 模幂：(base ** exponent) % modulus，平方-乘。
 *
 * @param {bigint} base
 * @param {bigint} exponent
 * @param {bigint} modulus
 * @returns {bigint}
 */
function modPow(base, exponent, modulus) {
  let result = 1n;
  let value = base % modulus;
  let power = exponent;

  while (power > 0n) {
    if (power & 1n) result = (result * value) % modulus;
    value = (value * value) % modulus;
    power >>= 1n;
  }

  return result;
}
