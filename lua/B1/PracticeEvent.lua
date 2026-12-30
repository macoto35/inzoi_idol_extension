local M = {}
local eventId = 'ZoiPop_PerformancePractice'
local memberId = 'ZoiPop_PracticeMember'

-- Keep existing rows intact when the mod is reloaded in the same world.
local function appendRow(alias, row)
    local id = row.ID
    local function registered()
        local ok, message, data = inzoi.cli.execute_with_params('data.table_get', { alias = alias, row = id })
        return ok and (data or message or ''):find(id, 1, true) ~= nil
    end
    if registered() then return false end
    local function append()
        return inzoi.cli.execute_with_params('data.patch', {
            method = 'Append',
            query = alias .. '[Id=' .. id .. ']',
            value = row,
        })
    end
    local ok, message = append()
    -- Only retry a casing mismatch explicitly reported by the patch schema.
    -- JSON table reads normalize acronyms, but Append requires exact field names.
    local function renameField(value, from, to)
        if value[from] ~= nil and value[to] == nil then
            value[to], value[from] = value[from], nil
        end
        for _, child in pairs(value) do
            if type(child) == 'table' then renameField(child, from, to) end
        end
    end
    local retried = {}
    while not ok and not registered() do
        local field, valid = tostring(message):match("Unknown field '([%w_]+)'.-Valid fields: %[(.-)%]")
        if not field or retried[field] then break end
        local replacement
        for name in valid:gmatch('[%w_]+') do
            if name:lower() == field:lower() and name ~= field then
                replacement = name
                break
            end
        end
        if not replacement then break end
        retried[field] = true
        renameField(row, field, replacement)
        ok, message = append()
    end
    if not registered() then error(id .. ': ' .. tostring(message)) end
    print('[ZoiPop] Registered ' .. alias .. ' ' .. id)
    return true
end

local function role(host)
    local count = host and 1 or 10
    return {
        ListKey = host and 'Role1' or 'Role2',
        RoleId = host and 'PracticeHost' or 'PracticeMember',
        NameTextId = host and { ko = '주최자', en = 'Host' } or { ko = '참여자', en = 'Participant' },
        bShowRoleName = true,
        IsHostRole = host,
        IsFixedRole = host,
        RequiredRole = host,
        MinRoleNum = host and 1 or 0,
        MaxRoleNum = count,
        PickNum = count,
        PickType = 'RelatedOnly',
        RoleConditionId = host and 'SocialEvent_Party_Role1' or memberId,
        -- A fresh role has empty recommended and banned activity lists.
        ActivityInfo = {
            DressCodeInfo = { DressCodeType = 'Sports', DefaultColorId = 'None', ColorCode = '' },
        },
    }
end

local updated = false

-- A Lua reload can leave the old template registered until world exit.
local function updateField(path, value)
    local ok, message = inzoi.cli.execute_with_params('data.patch', {
        method = 'Override',
        query = 'SocialEventTemplate[Id=' .. eventId .. '].' .. path,
        value = tostring(value),
    })
    if not ok then error(path .. ': ' .. tostring(message)) end
end

function M.register()
    -- Match the debut party's team check without excluding playable teammates.
    appendRow('Condition', {
        ID = memberId,
        AndConditionsList = { { Conditions = {
            { BaseObject = 'Target', Command = 'HasJob', CompareType = 'Equal', S1 = 'Idol' },
            { BaseObject = 'Self', Command = 'IsSameIdolTeam', CompareType = 'Equal' },
        } } },
    })
    local template = {
        ID = eventId,
        EventType = 'SocialEvent',
        SocialEventType = 'Normal',
        EventCategory = 'Default',
        bHideUI = false,
        ConditionInfo = { ConditionId = 'HasJob_Idol_Self' },
        DurationHour = 4,
        IsRepeatable = true,
        ScheduleInfoId = 'AdamEntertainment',
        DisplayInfo = {
            NameTextId = { ko = '공연 연습', en = 'Performance Practice' },
            DescTextId = { ko = '팀 멤버들과 함께 공연을 연습합니다.', en = 'Rehearse with your team.' },
            Icon = '/Game/UI/Icon/SocialEvent/SocialEvent_Icon_Celebrate.SocialEvent_Icon_Celebrate',
            Thumbnail = '/Game/UI/Icon/SocialEvent/SocialEvent_Image_Party.SocialEvent_Image_Party',
        },
        RecommendSiteInfos = {
            { MapName = 'Gangnam_Map', SiteIds = { 'Gangnam_Business_AdamEnt' } },
            { MapName = 'Default', SiteIds = { '{COMPANY}' } },
        },
        RoleInfos = { role(true), role(false) },
        UIVisibleInfo = { VisibleEventStopButton = true, VisibleActionPlayButton = true },
    }
    if not appendRow('SocialEventTemplate', template) and not updated then
        updateField('DurationHour', template.DurationHour)
        updateField('IsRepeatable', template.IsRepeatable)
        updateField('RoleInfos[RoleId=PracticeMember].PickType', template.RoleInfos[2].PickType)
        updateField('RoleInfos[RoleId=PracticeHost].ActivityInfo.DressCodeInfo.DressCodeType',
            template.RoleInfos[1].ActivityInfo.DressCodeInfo.DressCodeType)
    end
    updated = true
end

-- Preserve the native sequence's role IDs and its arrival/cleanup scripts.
local function meetingScript(id, target)
    return { ScriptId = id, ScriptTargetRoleId = target or 'None' }
end

local function meetingRole(host)
    local star = 'FanMeeting_Star'
    local roleInfo = {
        ListKey = host and 'Role1' or 'Role2',
        RoleId = host and star or 'FanMeeting_Fan',
        NameTextId = host and { ko = '주최자', en = 'Host' } or { ko = '참여자', en = 'Participant' },
        bShowRoleName = true,
        IsHostRole = host,
        IsFixedRole = host,
        RequiredRole = true,
        MinRoleNum = host and 1 or 6,
        MaxRoleNum = host and 1 or 20,
        PickNum = host and 1 or 6,
        PickType = host and 'RelatedOnly' or 'AnyRelationship',
        RoleConditionId = host and 'Check_GOE_LowTeen' or 'FanMeeting_FanRole',
        ActivityInfo = {
            AutonomyPickRatio = host and 0.5 or 0.8,
            RecommendedActivitys = { 'Friendship_Positive_Talk' },
            BannedActivitys = { 'Event_Fighting', 'Event_Negative' },
            DressCodeInfo = {
                DressCodeType = host and 'Party' or 'Everyday',
                DefaultColorId = 'None',
                ColorCode = '',
            },
        },
    }
    if host then
        roleInfo.ArrivedScriptInfos = { meetingScript('Add_DontMoveOver', star) }
        roleInfo.CancelScriptInfos = {
            meetingScript('FanMeeting_RemoveCake', star),
            meetingScript('FanMeeting_GiftPhase_Clear'),
            meetingScript('Remove_DontMoveOver', star),
        }
        roleInfo.FinishScriptInfos = {
            meetingScript('FanMeeting_RemoveCake', star),
            meetingScript('FanMeeting_Star_Finish'),
            meetingScript('FanMeeting_GiftPhase_Clear'),
            meetingScript('Remove_DontMoveOver', star),
        }
    else
        roleInfo.CancelScriptInfos = { meetingScript('FanMeeting_Fan_StopFollow') }
        roleInfo.FinishScriptInfos = {
            meetingScript('FanMeeting_Fan_Finish'),
            meetingScript('FanMeeting_Fan_StopFollow'),
        }
    end
    return roleInfo
end

local nativeId = 'SocialEvent_Star_FanMeeting'
local meetingId = 'ZoiPop_FanMeeting'

-- TakePlace and the later actions check the running template ID, not SequenceID.
local function enableMeetingActions()
    local gate = 'IsPlayingSiteEvent_StarFanMeeting'
    local function readGate()
        local ok, message, data = inzoi.cli.execute_with_params('data.table_get', {
            alias = 'Condition', row = gate,
        })
        if not ok then error(gate .. ': ' .. tostring(message)) end
        return data or message or ''
    end
    local function setGroups(field, groups)
        local ok, message = inzoi.cli.execute_with_params('data.patch', {
            method = 'Override', query = 'Condition[Id=' .. gate .. '].' .. field,
            value = groups,
        })
        if not ok then error(gate .. '.' .. field .. ': ' .. tostring(message)) end
    end
    local function playing(id)
        return { Conditions = {
            { BaseObject = 'Self', Command = 'IsPlayingSiteEvent', CompareType = 'Equal', S1 = id },
        } }
    end
    local function hasBoth(row)
        return row:find(nativeId, 1, true) and row:find(meetingId, 1, true)
    end
    local row = readGate()
    if not hasBoth(row) then
        if not row:find(nativeId, 1, true) or not row:find('"orConditionsList"%s*:%s*%[%s*%]') then
            error(gate .. ': unexpected event conditions')
        end
        setGroups('OrConditionsList', { playing(nativeId), playing(meetingId) })
        row = readGate()
    end
    -- Install both alternatives before removing the original native-only requirement.
    if not hasBoth(row) then error(gate .. ': missing event alternatives') end
    if row:find('"andConditionsList"%s*:%s*%[%s*%]') then return end
    local _, count = row:gsub('"command"%s*:', '')
    if count ~= 3 then error(gate .. ': unexpected additional conditions') end
    setGroups('AndConditionsList', '[]')
    row = readGate()
    if not hasBoth(row) or not row:find('"andConditionsList"%s*:%s*%[%s*%]') then
        error(gate .. ': event condition update failed')
    end
    print('[ZoiPop] Fan meeting actions enabled for both templates')
end

function M.registerFanMeeting()
    appendRow('SocialEventTemplate', {
        ID = meetingId,
        EventType = 'SocialEvent',
        SocialEventType = 'Normal',
        EventCategory = 'FanMeeting',
        bHideUI = false,
        ConditionInfo = { ConditionId = 'HasJob_Idol_Self' },
        DurationHour = 4,
        ScheduleInfoId = nativeId,
        SequenceID = nativeId,
        IsFixedOverrideTimeline = true,
        bAutoGrantDoorPrivilege = true,
        DisplayInfo = {
            NameTextId = { ko = '팬 미팅', en = 'Fan Meeting' },
            DescTextId = { ko = '야외 공연장에서 팬들과 만납니다.', en = 'Meet your fans at the outdoor stage.' },
            Icon = '/Game/UI/Icon/SocialEvent/SocialEvent_Icon_Fanmeeting_UIT.SocialEvent_Icon_Fanmeeting_UIT',
            Thumbnail = '/Game/UI/SocialEvent/Tex/SocialEvent_Icon_Event.SocialEvent_Icon_Event',
        },
        RecommendSiteInfos = {
            { MapName = 'Gangnam_Map', SiteIds = { 'Gangnam_Public_ConcertStage' } },
            { MapName = 'RedCity_Map', SiteIds = { 'RedCity_Public_Livestage' } },
            { MapName = 'StarCity_Map', SiteIds = { 'StarCity_Stage1' } },
        },
        RoleInfos = { meetingRole(true), meetingRole(false) },
        UIVisibleInfo = { VisibleEventStopButton = true, VisibleActionPlayButton = true },
    })
    enableMeetingActions()
end

return M
