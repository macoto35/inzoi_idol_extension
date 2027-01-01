--  -- B1 Main (presentation layer script)
-- Runs on the game thread. Use for visual/camera/FX/animation customization.
-- B1 cannot access simulation data directly; use inzoi.message to talk to B2.

local M = {}
local lastRequest
local lastSale
local lastCommunity
local requests = {
    gifts = 'ZoiPop.OpenFanGifts',
    vacancy = 'ZoiPop.CheckVacancy',
    recruit = 'ZoiPop.OpenRecruit',
    remove = 'ZoiPop.ChangeMember',
    stage = 'ZoiPop.OpenNewSong',
    rename = 'ZoiPop.OpenTeamRename',
    retire = 'ZoiPop.LeaveIdolTeam',
    disband = 'ZoiPop.DisbandIdolTeam',
}
local elapsed = 0
local config = ' mod_id=IdolExtension_6F460B94 section=ZoiPop key='

-- The phone UI and client Lua share the mod's configuration section.
-- Ignore old requests after loading a save or restarting the preview.
local function readRequest()
    local ok, message, data = inzoi.cli.execute('uimod.cfg_load' .. config .. 'request')
    if not ok then return nil end
    local value = data or message or ''
    local token, action = value:match('((%a+)_%d+_%d+)')
    if action == 'gifts' then
        return value:match('(gifts_%d+_%d+_%d[%d_]*)')
    end
    if action == 'remove' then
        return value:match('(%a+_%d+_%d+_%d+_%d+_%d+)')
    end
    if action == 'practice' or action == 'fanmeeting' or requests[action] then return token end
end

local function readCommunity()
    local ok, message, data = inzoi.cli.execute('uimod.cfg_load' .. config .. 'communityRequest')
    if not ok then return nil end
    local value = data or message or ''
    return value:match('(community%a*_%d+_%d+_%d+)')
end

-- Sales can arrive while a schedule or management request is being processed.
local function readSale()
    local ok, message, data = inzoi.cli.execute('uimod.cfg_load mod_id=IdolExtension_6F460B94 section=ZoiPop key=sale')
    if not ok then return nil end
    local value = data or message or ''
    return value:match('(sale_%d+_%d+_probe)') or value:match('(sale_%d+_%d+_%d+_%d[%d_]*)')
end

local function registerScheduleEvent(action)
    local ok, err = pcall(function ()
        local events = require('PracticeEvent')
        if action == 'fanmeeting' then events.registerFanMeeting() else events.register() end
    end)
    if not ok then print('[ZoiPop] ' .. action .. ' registration failed: ' .. tostring(err)) end
end

-- Let the HUD initialize the management menus, selected Zoi and input mode.
-- Resolve the current widget instance each time. Never click by coordinates.
local scheduleRequest
local function clickScheduleButton(window, name, suffix)
    local ok, message, data = inzoi.cli.execute_with_params('ui.find', {
        window = window, role = 'button', name = name,
    })
    if not ok then return false, message end
    for ref in (data or message or ''):gmatch('"ref"%s*:%s*"([^"]+)"') do
        if ref:sub(-#suffix) == suffix then
            return inzoi.cli.execute_with_params('ui.click', { ref = ref })
        end
    end
    return false, 'Button unavailable: ' .. name
end

local function advanceSchedule()
    local request = scheduleRequest
    if not request then return end
    request.attempts = request.attempts + 1
    if request.attempts > 5 or os.time() > request.expires then
        print('[ZoiPop] Schedule navigation stopped: ' .. tostring(request.reason))
        scheduleRequest = nil
        return
    end
    local ok, message, data = inzoi.cli.execute('ui.list_windows')
    if not ok then
        request.reason = message
        return
    end
    local windows = data or message or ''
    if windows:find('"ui_type"%s*:%s*"ScheduleEdit"') then
        print('[ZoiPop] ScheduleEdit opened via HUD')
        scheduleRequest = nil
        return
    end
    -- Some schedules present the current schedule controls before the editor.
    if windows:find('"ui_type"%s*:%s*"ScheduleControl"') then
        if request.editClicked then return end
        request.editClicked, request.reason = clickScheduleButton('ScheduleControl',
            'BW_Button_ScheduleEdit', '/BW_Button_ScheduleEdit')
    elseif not request.hudClicked then
        request.hudClicked, request.reason = clickScheduleButton('Hud',
            'BW_Button_Schedule', '/BW_WBP_HUD_Schedule_Button/BW_Button_Schedule')
    end
end

function M.on_begin()
    scheduleRequest = nil
    print('[ZoiPop] B1 stage bridge loaded')
    lastRequest = readRequest()
    lastSale = readSale()
    lastCommunity = readCommunity()
    registerScheduleEvent('practice')
    registerScheduleEvent('fanmeeting')
    elapsed = 0
end

---@param selfOrDelta table|number
---@param dt number|nil
function M.on_tick(selfOrDelta, dt)
    elapsed = elapsed + (dt or selfOrDelta)
    if elapsed < 0.5 then return end
    elapsed = 0
    local sale = readSale()
    if sale and sale ~= lastSale then
        lastSale = sale
        local id, stamp = sale:match('^sale_(%d+)_(%d+)_')
        local age = os.time() - math.floor(tonumber(stamp) / 1000)
        if age >= 0 and age <= 3 then
            inzoi.message.send_to_sim(tonumber(id), 'ZoiPop.GoodsSale', sale)
        end
    end
    local community = readCommunity()
    if community and community ~= lastCommunity then
        lastCommunity = community
        local id, stamp = community:match('^%a+_(%d+)_(%d+)_')
        local age = os.time() - math.floor(tonumber(stamp) / 1000)
        if age >= 0 and age <= 3 then
            inzoi.message.send_to_sim(tonumber(id), 'ZoiPop.Community', community)
        end
    end
    local token = readRequest()
    if not token or token == lastRequest then
        if scheduleRequest then advanceSchedule() end
        return
    end
    scheduleRequest = nil
    lastRequest = token
    local action, id, stamp = token:match('^(%a+)_(%d+)_(%d+)')
    local age = os.time() - math.floor(tonumber(stamp) / 1000)
    if age < 0 or age > 3 then return end
    if action == 'practice' or action == 'fanmeeting' then
        registerScheduleEvent(action)
        -- JS already checked the selected Zoi. Wait one poll for the phone to hide.
        scheduleRequest = { expires = math.floor(tonumber(stamp) / 1000) + 4, attempts = 0 }
        return
    end
    print('[ZoiPop] B1 sending ' .. token)
    local kind = requests[action]
    inzoi.message.send_to_sim(tonumber(id), kind, token)
end

function M.on_end()
    print("[] B1 Main shutdown")
end

return M
