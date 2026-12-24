(function() {
    if (window.__v5Power240vScriptLoaded) return;
    window.__v5Power240vScriptLoaded = true;


    const desktopMedia = window.matchMedia("(min-width: 1024px)");

    function setPanel(panel, button, open) {
        if (open) {
            panel.removeAttribute("hidden");
            window.requestAnimationFrame(function() {
                panel.classList.add("is-active");
            });
        } else {
            panel.classList.remove("is-active");
            window.setTimeout(function() {
                if (!panel.classList.contains("is-active")) {
                    panel.setAttribute("hidden", "");
                }
            }, 200);
        }

        document.documentElement.classList.toggle("overflow-hidden", open && !desktopMedia.matches);
        document.body.classList.toggle("overflow-hidden", open && !desktopMedia.matches);
        button.setAttribute("aria-expanded", open ? "true" : "false");
    }

    function initSection(section) {
        if (!section || section.dataset.power240vInitialized === "true") return;
        section.dataset.power240vInitialized = "true";

        const button = section.querySelector(".power-240v__button");
        const panel = section.querySelector(".power-240v__panel");
        const closeButton = section.querySelector(".power-240v__close");
        const pulse = section.querySelector(".power-240v__pulse");
        if (button && panel) {
            button.addEventListener("click", function() {
                const isOpen = !panel.classList.contains("is-active");
                if (pulse && desktopMedia.matches) {
                    pulse.setAttribute("hidden", "");
                    pulse.classList.remove("lg:flex");
                }
                setPanel(panel, button, isOpen);
            });

            if (closeButton) {
                closeButton.addEventListener("click", function() {
                    setPanel(panel, button, false);
                });
            }
        }
    }

    function initSections(root) {
        const container = root || document;
        const sections = container.matches && container.matches(".v5-3600pm-unleash-240v-power")
            ? [container]
            : container.querySelectorAll(".v5-3600pm-unleash-240v-power");

        sections.forEach(initSection);
    }

    function onReady() {
        initSections(document);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", onReady);
    } else {
        onReady();
    }

    document.addEventListener("shopify:section:load", function(event) {
        initSections(event.target);
    });
})();
