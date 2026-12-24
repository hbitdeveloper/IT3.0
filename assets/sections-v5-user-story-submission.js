
if (!customElements.get('user-story-form')) {
  customElements.define('user-story-form', class extends HTMLElement {
    connectedCallback() {
      if (this.initialized) {
        this.files.forEach(file => { file.preview = URL.createObjectURL(file.file) })
        this.renderFiles()
        return
      }
      this.initialized = true
      this.files = []
      this.uploading = 0
      this.submitting = false
      this.form = this.querySelector('form')
      this.settings = JSON.parse(this.querySelector('[data-story-settings]').textContent)
      this.submitButton = this.querySelector('[type="submit"]')
      this.fileInput = this.querySelector('[type="file"]')
      this.fields = [...this.querySelectorAll('[data-required]')]
      this.form.addEventListener('submit', event => this.submit(event))
      this.fields.forEach(field => {
        field.addEventListener('input', () => {
          if (field.getAttribute('aria-invalid') === 'true') this.validateField(field)
          if (field.name === 'story') this.updateCounter()
        })
      })
      this.querySelector('[data-add-file]').addEventListener('click', () => this.fileInput.click())
      this.fileInput.addEventListener('change', () => this.addFiles())
      this.querySelector('[data-reset]').addEventListener('click', () => this.reset())
    }

    disconnectedCallback() {
      this.files.forEach(file => URL.revokeObjectURL(file.preview))
    }

    message(key, text) {
      const element = this.querySelector(`[data-error="${key}"]`)
      element.textContent = text
      element.classList.toggle('hidden', !text)
    }

    validateField(field) {
      let error = ''
      if (field.type === 'checkbox') {
        if (!field.checked) error = this.settings.privacy_error
      } else if (!field.value.trim()) {
        error = this.settings.required_error
      } else if (field.name === 'email' && (field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(field.value.trim()))) {
        error = this.settings.email_error
      } else if (field.value.length > field.maxLength) {
        error = this.settings.length_error
      }
      field.setAttribute('aria-invalid', String(Boolean(error)))
      this.message(field.name, error)
      return !error
    }

    updateCounter() {
      const story = this.form.elements.story
      this.querySelector('[data-counter]').textContent = `${story.value.length}/2000`
      story.style.height = 'auto'
      story.style.height = `${story.scrollHeight}px`
    }

    updateBusy() {
      this.submitButton.toggleAttribute('disabled', this.submitting || this.uploading > 0)
      this.submitButton.toggleAttribute('loading', this.submitting)
      this.form.setAttribute('aria-busy', String(this.submitting || this.uploading > 0))
      this.querySelector('fieldset').disabled = this.submitting
    }

    renderFiles() {
      const list = this.querySelector('[data-file-list]')
      list.querySelectorAll('.story-file').forEach(element => element.remove())
      this.files.forEach(item => {
        const wrapper = document.createElement('div')
        wrapper.className = 'story-file relative h-20 w-20'
        const preview = document.createElement(item.kind === 'image' ? 'img' : 'video')
        preview.className = 'h-20 w-20 object-cover'
        preview.src = item.preview
        if (item.kind === 'image') preview.alt = item.file.name
        else {
          preview.muted = true
          preview.playsInline = true
          preview.preload = 'metadata'
          preview.setAttribute('aria-label', item.file.name)
        }
        wrapper.append(preview)
        if (item.uploading || item.error) {
          const status = document.createElement('span')
          status.className = item.error ? 'story-file-status absolute bottom-0 left-0 w-full bg-black/60 text-center text-xs text-white' : 'story-file-loading absolute inset-0 grid place-items-center bg-white'
          if (item.error) status.textContent = this.settings.upload_failed_text
          else {
            status.setAttribute('role', 'status')
            status.setAttribute('aria-label', 'Uploading file')
            const spinner = document.createElement('span')
            spinner.className = 'block h-8 w-8 animate-spin rounded-full border-2 border-solid border-gray-100 border-t-blue-300'
            spinner.setAttribute('aria-hidden', 'true')
            status.append(spinner)
          }
          wrapper.append(status)
        }
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.className = 'story-remove absolute -right-2 -top-2 h-5 w-5 cursor-pointer rounded-full border-0 bg-neutral-500 p-0 text-base leading-5 text-white disabled:cursor-not-allowed disabled:opacity-50'
        remove.textContent = '×'
        remove.setAttribute('aria-label', `Remove attachment: ${item.file.name}`)
        remove.addEventListener('click', () => {
          this.files = this.files.filter(file => file !== item)
          URL.revokeObjectURL(item.preview)
          this.renderFiles()
          if (!this.files.some(file => file.error)) this.message('upload', '')
        })
        wrapper.append(remove)
        list.insertBefore(wrapper, this.querySelector('[data-add-file]'))
      })
    }

    async addFiles() {
      const selected = [...this.fileInput.files]
      this.fileInput.value = ''
      this.message('upload', '')
      const pending = []
      for (const file of selected) {
        const extension = file.name.split('.').pop().toLowerCase()
        const types = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' }
        const mime = types[extension]
        if (!mime || (file.type && file.type !== mime)) {
          this.message('upload', this.settings.format_error)
          continue
        }
        const kind = mime.startsWith('image/') ? 'image' : 'video'
        if (file.size > (kind === 'image' ? 10 : 100) * 1024 * 1024) {
          this.message('upload', this.settings.size_error)
          continue
        }
        if (this.files.length >= 10) {
          this.message('upload', this.settings.count_error)
          continue
        }
        const item = { file, kind, extension, preview: URL.createObjectURL(file), uploading: true, progress: 0, url: '' }
        this.files.push(item)
        pending.push(item)
      }
      this.uploading += pending.length
      this.updateBusy()
      this.renderFiles()
      await Promise.all(pending.map(item => this.upload(item)))
    }

    createEmailPreview(item) {
      return new Promise(resolve => {
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        if (!context) { resolve(null); return }
        const media = document.createElement(item.kind === 'image' ? 'img' : 'video')
        const source = URL.createObjectURL(item.file)
        let finished = false
        const finish = fallback => {
          if (finished) return
          finished = true
          clearTimeout(timeout)
          try {
            if (fallback) {
              if (item.kind !== 'video') { resolve(null); return }
              canvas.width = 480
              canvas.height = 270
              context.fillStyle = '#f5f5f3'
              context.fillRect(0, 0, 480, 270)
              context.fillStyle = '#ff6727'
              context.beginPath()
              context.arc(240, 135, 36, 0, Math.PI * 2)
              context.fill()
              context.fillStyle = '#ffffff'
              context.beginPath()
              context.moveTo(231, 116)
              context.lineTo(231, 154)
              context.lineTo(258, 135)
              context.closePath()
              context.fill()
            } else {
              const width = media.naturalWidth || media.videoWidth
              const height = media.naturalHeight || media.videoHeight
              if (!width || !height) throw new Error('Preview unavailable')
              const scale = Math.min(1, 640 / Math.max(width, height))
              canvas.width = Math.max(1, Math.round(width * scale))
              canvas.height = Math.max(1, Math.round(height * scale))
              context.fillStyle = '#ffffff'
              context.fillRect(0, 0, canvas.width, canvas.height)
              context.drawImage(media, 0, 0, canvas.width, canvas.height)
            }
            canvas.toBlob(resolve, 'image/jpeg', .8)
          } catch (error) {
            resolve(null)
          } finally {
            media.onload = media.onerror = media.onloadedmetadata = media.onloadeddata = media.onseeked = null
            if (item.kind === 'video') {
              media.pause()
              media.removeAttribute('src')
              media.load()
            }
            URL.revokeObjectURL(source)
          }
        }
        const timeout = setTimeout(() => finish(true), 10000)
        media.onerror = () => finish(true)
        if (item.kind === 'image') {
          media.onload = () => finish(false)
        } else {
          media.muted = true
          media.playsInline = true
          media.preload = 'auto'
          media.onloadedmetadata = () => {
            if (Number.isFinite(media.duration) && media.duration > .1) {
              media.currentTime = Math.min(1, media.duration / 2)
            }
          }
          media.onseeked = () => finish(false)
          media.onloadeddata = () => {
            if (!media.seeking) finish(false)
          }
        }
        media.src = source
      })
    }

    async upload(item) {
      try {
        const response = await window.Jackery.Utils.get('/osconsumerapi/v1/aws/get-sts', { auth: false })
        if (!window.AWS || !response.data) throw new Error('Upload unavailable')
        const filename = `user-story/${Date.now()}-${crypto.randomUUID()}.${item.extension}`
        const result = await window.Jackery.Utils.uploadToS3({ file: item.file, filename }, response.data)
        if (!result.Location || !/^https?:\/\//i.test(result.Location)) throw new Error('Missing upload URL')
        item.url = result.Location
        if (this.files.includes(item)) {
          try {
            const preview = await this.createEmailPreview(item)
            if (preview && this.files.includes(item)) {
              const previewFile = new File([preview], 'preview.jpg', { type: 'image/jpeg' })
              const uploadedPreview = await window.Jackery.Utils.uploadToS3({ file: previewFile, filename: filename + '-preview.jpg' }, response.data)
              if (/^https?:\/\//i.test(uploadedPreview.Location || '')) item.emailPreviewUrl = uploadedPreview.Location
            }
          } catch (error) {
            // Keep the original file link available when preview generation or upload fails.
          }
        }
      } catch (error) {
        item.error = true
        if (this.files.includes(item)) this.message('upload', this.settings.upload_error)
      } finally {
        item.uploading = false
        this.uploading--
        if (this.isConnected) {
          this.renderFiles()
          this.updateBusy()
        }
      }
    }

    buildEmail() {
      const content = this.querySelector('[data-email-template]').content.cloneNode(true)
      ;['nickname', 'email', 'title', 'story'].forEach(name => {
        content.querySelector(`[data-email-field="${name}"]`).textContent = this.form.elements[name].value.trim()
      })
      const attachments = content.querySelector('[data-email-field="attachments"]')
      this.files.forEach(item => {
        const paragraph = document.createElement('p')
        const link = document.createElement('a')
        link.href = item.url
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        const previewUrl = item.emailPreviewUrl || (item.kind === 'image' && item.extension !== 'webp' ? item.url : '')
        if (previewUrl) {
          const image = document.createElement('img')
          image.src = previewUrl
          image.alt = item.file.name
          image.width = 320
          image.style.cssText = 'display:block;width:320px;max-width:100%;height:auto;border:0;margin-bottom:8px;'
          link.append(image)
        }
        const label = document.createElement('span')
        label.textContent = (item.kind === 'video' ? '▶ View video: ' : 'View image: ') + item.file.name
        link.append(label)
        paragraph.append(link)
        paragraph.style.cssText = 'margin:0 0 20px;'
        attachments.append(paragraph)
      })
      return `<!doctype html><html><head><meta charset="UTF-8"></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#242f20;">${content.querySelector('table').outerHTML}</body></html>`
    }

    async submit(event) {
      event.preventDefault()
      if (this.uploading || this.submitting) return
      this.message('submit', '')
      const valid = this.fields.map(field => this.validateField(field)).every(Boolean)
      if (!valid) {
        this.fields.find(field => field.getAttribute('aria-invalid') === 'true').focus()
        return
      }
      if (this.files.some(file => !file.url || file.error)) {
        this.message('upload', this.settings.upload_error)
        return
      }
      this.submitting = true
      this.updateBusy()
      try {
        const recipient = this.settings.recipient.split(';').map(email => email.trim()).filter(Boolean).join(',')
        if (!recipient) throw new Error('Missing email configuration')
        const result = await window.Jackery.Utils.post('/osconsumerapi/v1/com/v2/email/forward', {
          content: this.buildEmail(),
          html: true,
          recipient,
          applyUser: this.form.elements.email.value.trim(),
          subject: this.settings.subject
        })
        if (result.code !== 200) throw new Error('Email submission failed')
        this.form.classList.replace('flex', 'hidden')
        this.querySelector('[data-success]').classList.replace('hidden', 'flex')
        this.querySelector('[data-success-title]').focus()
        gaPushDataLayer('global_component_click', {
          module: 'jackery_stories',
          button_name: this.settings.submit_text,
          interaction_effect: 'form_submit',
          status: window.pageInfo?.customerInfo?.id ? 'logged_in' : 'tourist'
        })
      } catch (error) {
        this.message('submit', error?.code === 30001 && error.message ? error.message : this.settings.network_error)
      } finally {
        this.submitting = false
        this.updateBusy()
      }
    }

    reset() {
      this.form.reset()
      this.files.forEach(file => URL.revokeObjectURL(file.preview))
      this.files = []
      this.renderFiles()
      this.querySelectorAll('[data-error]').forEach(element => { element.textContent = ''; element.classList.add('hidden') })
      this.fields.forEach(field => field.removeAttribute('aria-invalid'))
      this.querySelector('[data-success]').classList.replace('flex', 'hidden')
      this.form.classList.replace('hidden', 'flex')
      this.form.elements.story.style.height = ''
      this.querySelector('[data-counter]').textContent = '0/2000'
      this.fields[0].focus()
    }
  })
}
