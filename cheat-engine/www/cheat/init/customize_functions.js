import {MessageCheat} from '../js/CheatHelper.js'

const cheatControls = '#cheat-modal, .v-dialog, .v-menu__content, .v-overlay--active, .v-snack__wrapper'
const pointerEvents = [
    'touchstart', 'touchmove', 'touchend', 'touchcancel',
    'pointerdown', 'mousedown', 'mousemove', 'mouseup', 'click', 'wheel'
]

export function isolateCheatPointerEvents (root) {
    function stopGameInput (event) {
        if (!(event.target instanceof Element) || !event.target.closest(cheatControls)) return
        if (event.type === 'mouseup' && event.button === 0 && TouchInput._mousePressed) return

        // MV and MZ bind TouchInput to document. The target receives the event
        // first, and the browser can still generate its normal click after a tap.
        event.stopPropagation()
    }

    for (const name of pointerEvents) root.addEventListener(name, stopGameInput)
    return () => {
        for (const name of pointerEvents) root.removeEventListener(name, stopGameInput)
    }
}

export function customizeRPGMakerFunctions () {
    const wheelState = Utils.RPGMAKER_NAME === 'MV' ? '_events' : '_newState'
    TouchInput._onWheel = function (event) {
        this[wheelState].wheelX += event.deltaX
        this[wheelState].wheelY += event.deltaY
    }

    MessageCheat.initialize()
}
