export function currentMapId () {
    return typeof $gameMap !== 'undefined' && $gameMap ? $gameMap.mapId() : 0
}

export function liveMapReady () {
    return currentMapId() > 0 && $dataMap && $gamePlayer && !$gamePlayer.isTransferring()
}

export function loadMap (id) {
    const filename = 'Map' + ('00' + id).slice(-Math.max(3, String(id).length)) + '.json'
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest()
        const fail = () => reject(new Error('无法读取地图文件 ' + filename))
        request.open('GET', 'data/' + filename)
        request.overrideMimeType('application/json')
        request.timeout = 10000
        request.onerror = request.ontimeout = fail
        request.onload = () => {
            if (request.status >= 400) return fail()
            try {
                const map = JSON.parse(request.responseText)
                if (!Number.isInteger(map.width) || map.width <= 0 ||
                    !Number.isInteger(map.height) || map.height <= 0 ||
                    !Array.isArray(map.data) || !Array.isArray(map.events)) return fail()
                resolve(map)
            } catch (error) {
                fail()
            }
        }
        request.send()
    })
}

export function canTeleport () {
    return liveMapReady() && SceneManager._scene instanceof Scene_Map && !SceneManager.isSceneChanging()
}

export function teleportToCell (mapId, cell) {
    if (!canTeleport()) return
    if (mapId === currentMapId()) {
        $gamePlayer.locate(cell.x, cell.y)
        $gamePlayer.refresh()
    } else {
        $gamePlayer.reserveTransfer(mapId, cell.x, cell.y, $gamePlayer.direction(), 0)
    }
}

export function pageConditions (page) {
    const c = page.conditions || {}
    const conditions = []
    if (c.switch1Valid) conditions.push({ kind: 'switch', id: c.switch1Id })
    if (c.switch2Valid) conditions.push({ kind: 'switch', id: c.switch2Id })
    if (c.variableValid) conditions.push({ kind: 'variable', id: c.variableId, minimum: c.variableValue })
    if (c.selfSwitchValid) conditions.push({ kind: 'selfSwitch', id: c.selfSwitchCh })
    if (c.itemValid) conditions.push({ kind: 'item', id: c.itemId })
    if (c.actorValid) conditions.push({ kind: 'actor', id: c.actorId })
    return conditions
}

export function readCondition (mapId, eventId, condition) {
    const { kind, id, minimum } = condition
    let name, value, editable = true
    switch (kind) {
        case 'switch':
            name = '开关 #' + id + ' ' + ($dataSystem.switches[id] || '')
            value = $gameSwitches.value(id)
            editable = id > 0 && id < $dataSystem.switches.length
            break
        case 'selfSwitch':
            name = '独立开关 ' + id
            value = selfSwitchValue(mapId, eventId, id)
            break
        case 'variable': {
            name = '变量 #' + id + ' ' + ($dataSystem.variables[id] || '') + ' ≥ ' + minimum
            value = $gameVariables.value(id)
            const raw = $gameVariables._data[id]
            editable = id > 0 && id < $dataSystem.variables.length &&
                (raw == null || ['number', 'string', 'boolean'].indexOf(typeof raw) >= 0)
            return { kind, id, minimum, name, value, editable, met: !(value < minimum) }
        }
        case 'item': {
            const item = $dataItems[id]
            name = '持有 ' + (item ? item.name : '道具 #' + id)
            value = !!item && $gameParty.hasItem(item)
            editable = !!item
            break
        }
        case 'actor': {
            const actor = $dataActors[id]
            name = (actor ? actor.name : '角色 #' + id) + ' 在队伍中'
            const members = $gameParty.members()
            value = !!actor && members.some(member => member.actorId() === id)
            editable = !!actor && !$gameParty.inBattle()
            break
        }
    }
    return { kind, id, name, value, editable, met: !!value }
}

export function inferredPageIndex (mapId, event) {
    for (let index = event.pages.length - 1; index >= 0; index--) {
        const page = event.pages[index]
        if (page && pageConditions(page).every(condition => readCondition(mapId, event.id, condition).met)) {
            return index
        }
    }
    return -1
}

export function selfSwitchValue (mapId, eventId, letter) {
    return $gameSelfSwitches.value([mapId, eventId, letter])
}

export function setSelfSwitch (mapId, eventId, letter, value) {
    $gameSelfSwitches.setValue([mapId, eventId, letter], value)
}

export function writeCondition (mapId, eventId, condition, value) {
    const { kind, id, editable } = readCondition(mapId, eventId, condition)
    if (!editable) return
    switch (kind) {
        case 'switch': $gameSwitches.setValue(id, value); break
        case 'selfSwitch': setSelfSwitch(mapId, eventId, id, value); break
        case 'variable': $gameVariables.setValue(id, value); break
        case 'item': $gameParty.gainItem($dataItems[id], 1); break
        case 'actor':
            if (value) {
                $gameParty.addActor(id)
            } else if ($gameParty.members().some(actor => actor.actorId() !== id && actor.isAlive())) {
                $gameParty.removeActor(id)
            }
            break
    }
}

export function mapPassage (map, x, y, direction) {
    const tileset = $dataTilesets[map.tilesetId]
    if (!tileset) return false
    const bit = 1 << (direction / 2 - 1)
    for (let layer = 3; layer >= 0; layer--) {
        const tile = map.data[(layer * map.height + y) * map.width + x] || 0
        const flag = tileset.flags[tile] || 0
        if (flag & 0x10) continue
        return (flag & bit) === 0
    }
    return false
}
