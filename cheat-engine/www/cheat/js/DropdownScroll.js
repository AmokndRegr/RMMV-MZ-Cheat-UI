const activeMenu = '.v-menu__content.menuable__content__active'

function setStyle (element, property, value) {
    if (element.style.getPropertyValue(property) !== value) element.style.setProperty(property, value)
}

function fitMenu (menu, viewport) {
    const height = viewport ? viewport.height : window.innerHeight
    const top = (viewport ? viewport.offsetTop : 0) + 4
    const available = Math.max(0, Math.floor(height - 8))
    const configured = /^\d+(\.\d+)?px$/.test(menu.style.maxHeight) ? parseFloat(menu.style.maxHeight) : available
    setStyle(menu, '--cheat-dropdown-height', Math.min(configured, available) + 'px')

    // Vuetify calculates this coordinate relative to its own offset parent.
    const parent = menu.offsetParent
    const origin = parent ? parent.getBoundingClientRect().top + parent.clientTop - parent.scrollTop : 0
    const preferredTop = parseFloat(menu.style.top) + origin
    if (Number.isFinite(preferredTop)) {
        const bottomLimit = Math.max(top, top + available - menu.offsetHeight)
        const correctedTop = Math.max(top, Math.min(preferredTop, bottomLimit))
        setStyle(menu, '--cheat-dropdown-top', (correctedTop - origin) + 'px')
    }
}

function createControls (menu) {
    const footer = document.createElement('div')
    footer.className = 'cheat-dropdown-scroll'
    footer.hidden = true
    footer.setAttribute('role', 'group')
    footer.setAttribute('aria-label', '下拉选项滚动')

    function addButton (direction, label, icon) {
        const button = document.createElement('button')
        const glyph = document.createElement('span')
        button.type = 'button'
        button.title = label
        button.setAttribute('aria-label', label)
        glyph.className = 'mdi ' + icon
        glyph.setAttribute('aria-hidden', 'true')
        button.appendChild(glyph)
        footer.appendChild(button)
        button.addEventListener('click', () => {
            menu.scrollTop += direction * Math.max(1, Math.floor((menu.clientHeight - footer.offsetHeight) * 0.85))
            refreshButtons()
        })
        return button
    }

    const up = addButton(-1, '向上滚动选项', 'mdi-chevron-up')
    const down = addButton(1, '向下滚动选项', 'mdi-chevron-down')

    function refreshButtons () {
        footer.hidden = menu.scrollHeight - footer.offsetHeight <= menu.clientHeight + 1
        up.disabled = menu.scrollTop < 1
        down.disabled = menu.scrollHeight - menu.clientHeight - menu.scrollTop < 1
    }

    // Keep focus on the select field and avoid triggering VMenu's option click handler.
    footer.addEventListener('mousedown', event => event.preventDefault())
    footer.addEventListener('click', event => event.stopPropagation())
    menu.addEventListener('scroll', refreshButtons)
    menu.classList.add('cheat-dropdown-fitted')
    menu.appendChild(footer)
    return {
        refresh (viewport) {
            if (footer.parentElement !== menu) menu.appendChild(footer)
            if (!menu.getClientRects().length) return
            fitMenu(menu, viewport)
            refreshButtons()
        },
        destroy () {
            menu.removeEventListener('scroll', refreshButtons)
            footer.remove()
            menu.classList.remove('cheat-dropdown-fitted')
            menu.style.removeProperty('--cheat-dropdown-height')
            menu.style.removeProperty('--cheat-dropdown-top')
        }
    }
}

export function installDropdownScroll (root) {
    const controlsByMenu = new Map()
    const viewport = window.visualViewport
    let refreshTimer = null

    function refresh () {
        refreshTimer = null
        const openMenus = new Set(Array.from(root.querySelectorAll(activeMenu))
            .filter(menu => menu.querySelector('[role="listbox"]')))
        for (const [menu, controls] of controlsByMenu) {
            if (openMenus.has(menu)) continue
            controls.destroy()
            controlsByMenu.delete(menu)
        }
        for (const menu of openMenus) {
            if (!controlsByMenu.has(menu)) controlsByMenu.set(menu, createControls(menu))
            controlsByMenu.get(menu).refresh(viewport)
        }
    }

    function scheduleRefresh () {
        if (refreshTimer === null) refreshTimer = setTimeout(refresh, 0)
    }

    // Vuetify detaches these menus from the panel and appends them to its application root.
    const observer = new MutationObserver(records => {
        if (records.some(record => record.type === 'childList' || record.target.matches('.v-menu__content'))) {
            scheduleRefresh()
        }
    })
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] })
    window.addEventListener('resize', scheduleRefresh)
    if (viewport) {
        viewport.addEventListener('resize', scheduleRefresh)
        viewport.addEventListener('scroll', scheduleRefresh)
    }
    scheduleRefresh()

    return () => {
        observer.disconnect()
        clearTimeout(refreshTimer)
        window.removeEventListener('resize', scheduleRefresh)
        if (viewport) {
            viewport.removeEventListener('resize', scheduleRefresh)
            viewport.removeEventListener('scroll', scheduleRefresh)
        }
        for (const controls of controlsByMenu.values()) controls.destroy()
        controlsByMenu.clear()
    }
}
