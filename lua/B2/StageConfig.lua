local M = {}
local bound = {}
local lastToken
local lastCommunityToken

---@param id integer
function M.isBound(id)
    return bound[id] ~= nil
end

---@param id integer
function M.notifyPossessed(id)
    local ok, reason = pcall(inzoi.message.send_to_client, id, 'zoipop_possessed',
        '{"entity_id":' .. tostring(id) .. '}')
    print('[ZoiPop] possession ' .. tostring(id) .. (ok and '' or ' failed: ' .. tostring(reason)))
end

---@param self table
---@param owner FB2Character
function M.on_possessed(self, owner)
    M.notifyPossessed(owner:GetEntityId().Value)
end

---@param self table
---@param owner FB2Character
function M.on_begin(self, owner)
    self.owner = owner
    local id = owner:GetEntityId().Value
    self.zoiId = id
    bound[id] = (bound[id] or 0) + 1
    if inzoi.entity.is_possessed(id) then
        print('[ZoiPop] B2 StageConfig bound ' .. tostring(id))
    end
end

---@param self table
---@param owner FB2Character
function M.on_end(self, owner)
    local id = self.zoiId
    if not id or not bound[id] then return end
    bound[id] = bound[id] > 1 and bound[id] - 1 or nil
end

-- Only used if entity.reflect omits MyFeeds.
local function quoteJSON(value)
    local escaped = tostring(value or ''):gsub('[%c"\\]', function(c)
        return string.format('\\u%04x', string.byte(c))
    end)
    return '"' .. escaped .. '"'
end

local function communityFeeds(owner, id)
    local ok, feeds = pcall(function()
        if not owner then return nil end
        local fame = owner:GetComponent(inzoi.EB2ComponentType.Fame)
        return fame:GetMyFeeds()
    end)
    -- Some builds expose only the base FB2Component through GetComponent.
    if not ok or not feeds then feeds = inzoi.getB2Manager('FB2SNSManager'):GetFeedList() end
    local rows = {}
    for _, feed in ipairs(feeds) do
        if feed.EntityId.Value == id and feed.Id > 0 then
            local tags = {}
            for _, tag in ipairs(feed.HashTagTextIds or {}) do tags[#tags + 1] = quoteJSON(tag) end
            local data = string.format(
                '{"id":"%s","createdTicks":"%s","body":%s,"feedId":%s,"photoId":%s,"likeCount":%s,"hashTagTextIds":[%s]}',
                feed.Id, feed.CreatedTicks, quoteJSON(feed.Body), quoteJSON(feed.FeedId),
                quoteJSON(feed.PhotoId), feed.LikeCount, table.concat(tags, ','))
            rows[#rows + 1] = { ticks = feed.CreatedTicks, id = feed.Id, data = data }
        end
    end
    table.sort(rows, function(a, b)
        if a.ticks == b.ticks then return a.id > b.id end
        return a.ticks > b.ticks
    end)
    local output = {}
    for i = 1, math.min(#rows, 25) do output[i] = rows[i].data end
    return '[' .. table.concat(output, ',') .. ']'
end

---@param actor FB1EntityId
local function hasVacancy(actor)
    local context = inzoi.FB2ScriptContext(actor, inzoi.EB1ScriptReason.Career)
    local condition = inzoi.FB1Condition()
    condition.BaseObject = inzoi.EB1BaseObject.Self
    condition.Command = inzoi.EB1ConditionType.HasEmptyIdolTeamSlot
    condition.CompareType = inzoi.EB1CompareType.Equal
    return inzoi.FB2Script_Idol.Condition_HasEmptyIdolTeamSlot(context, condition)
end

---@param entityId FB1EntityId
---@param action string
local function executeAction(entityId, action)
    local context = inzoi.FB2ScriptContext(entityId, inzoi.EB1ScriptReason.Career)
    local command = inzoi.FB1Execute()
    command.BaseObject = inzoi.EB1BaseObject.Self
    if action == 'retire' then
        command.Command = inzoi.EB1ExecuteType.LeaveIdolTeam
        -- Leave the team only. S2 would also end the company contract.
        command.S1 = 'Voluntary'
        inzoi.FB2Script_Idol.Execute_LeaveIdolTeam(context, command)
        return
    end
    if action == 'disband' then
        command.Command = inzoi.EB1ExecuteType.DisbandIdolTeam
        -- Voluntary team disbandment. Leave S2 unset to keep company contracts.
        command.S1 = 'Retired'
        inzoi.FB2Script_Idol.Execute_DisbandIdolTeam(context, command)
        return
    end
    if action == 'recruit' then
        command.Command = inzoi.EB1ExecuteType.OpenIdolTeamFormationUI
        command.S1 = 'FillVacancy'
        inzoi.FB2Script_Idol.Execute_OpenIdolTeamFormationUI(context, command)
        return
    end
    if action == 'rename' then
        command.Command = inzoi.EB1ExecuteType.OpenIdolTeamRenameUI
        inzoi.FB2Script_Idol.Execute_OpenIdolTeamRenameUI(context, command)
        return
    end
    command.Command = inzoi.EB1ExecuteType.OpenStageConfigUI
    command.S1 = 'NewSong'
    inzoi.B2Script_SiteEvent.Execute_OpenStageConfigUI(context, command)
end

---@param actor FB1EntityId
---@param target integer
local function removeMember(actor, target)
    assert(target > 0 and target ~= actor.Value and inzoi.entity.is_character(target), 'Invalid target Zoi')
    local targetId = inzoi.FB1EntityId()
    targetId.Value = target
    assert(targetId.Value == target, 'Invalid target ID')
    print('[ZoiPop] LeaveIdolTeam target=' .. tostring(targetId.Value))
    executeAction(targetId, 'retire')
end

-- Mirror the two Fan_OpenGift reactions after the native box transaction succeeds.
local function fanReaction(owner, good)
    local context = inzoi.FB2ScriptContext(owner, inzoi.EB1ScriptReason.Interaction)
    local command = inzoi.FB1Execute()
    command.BaseObject = inzoi.EB1BaseObject.Self
    command.Command = inzoi.EB1ExecuteType.RemoveBuff
    command.S1 = 'Buff_Fan_LetterArrived'
    inzoi.FB2Script_Buff.Execute_RemoveBuff(context, command)
    command.Command = inzoi.EB1ExecuteType.AddBuff
    command.S1 = good and 'Buff_Fan_GoodGift' or 'Buff_Fan_BadGift'
    inzoi.FB2Script_Buff.Execute_AddBuff(context, command)
    if good then
        command.S1 = 'Buff_Fan_GiftReceived'
        inzoi.FB2Script_Buff.Execute_AddBuff(context, command)
    end
    command.Command = inzoi.EB1ExecuteType.AddSpeechBubble
    command.S1 = good and 'SpeechBubble_Fan_GoodGift' or 'SpeechBubble_Fan_BadGift'
    inzoi.FB2Script_SpeechBubble.Execute_AddSpeechBubble(context, command)
end

-- Restrict the search to objects allocated by this synchronous OpenGiftBox call.
local function giftItem(entities, owner, before, expected)
    local found
    for id = before + 1, entities:GetLastEntityId() do
        local key = inzoi.FB1EntityId()
        key.Value = id
        local item = entities:FindGameObject(key)
        if item and item.OwnershipData.OwnerId.Value == owner.Value and
            (not expected or expected == '' or expected == 'None' or item:GetObjectId() == expected) then
            assert(not found, 'Multiple new items for one gift')
            found = key
        end
    end
    return assert(found, 'New gift item not found')
end

local function reflectGiftEntity(id, component)
    local params = { entity_id = id, component = component }
    local ok, message, data = inzoi.cli.execute_with_params('entity.reflect', params)
    assert(ok, message or 'Cannot inspect gift recipient')
    local json = data and data ~= '' and data or message
    return (json:gsub('%s+', ''))
end

local function pocketContents(pocket)
    local json = reflectGiftEntity(pocket.Value)
    return assert(json:match('"ownedEntityIds":(%b[])'), 'Cannot read pocket contents')
end

local function inPocket(pocket, item)
    local ids = pocketContents(pocket)
    return ids:find('"value":' .. tostring(item.Value) .. '}', 1, true) ~= nil
end

local function storeGift(character, pocket, item)
    if inPocket(pocket, item) then return end
    -- Opening a gift can attach it to a hand. Never detach a previous possession.
    local posture = reflectGiftEntity(character:GetEntityId().Value, 'FB2PostureComponent')
    local hands = assert(posture:match('"grabStates":(%b{})'), 'Cannot inspect hands')
    local function holds(name)
        local state = hands:match('"' .. name .. '":(%b{})')
        return state and tonumber(state:match('"entityId":{"value":(%d+)}')) == item.Value
    end
    if holds('rightHand') then
        character:DetachGameObjectAndPutInInventory(inzoi.EB1HandType.RightHand)
    elseif holds('leftHand') then
        character:DetachGameObjectAndPutInInventory(inzoi.EB1HandType.LeftHand)
    else
        character:PutInInventory(item)
    end
    assert(inPocket(pocket, item), 'Item missing from pocket: ' .. tostring(item.Value))
end

local function openFanGifts(actor, recipients)
    local entities = inzoi.getB2Manager('FB2EntityManager')
    local gifts = inzoi.getB2Manager('FB2GiftManager')
    local household = assert(entities:FindHousehold(inzoi.FB2ControllerSystem.GetPossessedHouseholdId()))
    local selected, owners = {}, {}
    for id in recipients:gmatch('%d+') do selected[tonumber(id)] = true end
    for _, member in ipairs(household.Members) do
        if selected[member.Value] then owners[member.Value] = member end
    end
    assert(owners[actor.Value], 'Household changed')

    -- Opening a box mutates the owner's list. Snapshot numeric ids first.
    local pending, seen = {}, {}
    for _, owner in pairs(owners) do
        local owned = gifts:FindOwnedGifts(owner)
        for _, key in ipairs(owned and owned.EntityIds or {}) do
            local box = entities:FindGameObject(key)
            if box and box:GetObjectId() == 'FanGiftbox' and not seen[key.Value] then
                seen[key.Value] = true
                pending[#pending + 1] = { owner = owner, id = key.Value }
            end
        end
    end
    local opened, stored, blocked = 0, 0, {}
    for _, entry in ipairs(pending) do
        local ok, err = pcall(function()
            assert(not blocked[entry.owner.Value], 'Previous gift storage unconfirmed')
            local key = inzoi.FB1EntityId()
            key.Value = entry.id
            local data = assert(gifts:FindGiftData(key))
            assert(data.ToEntityId.Value == entry.owner.Value and data.GiftEntityId.Value == entry.id,
                'Gift recipient changed')
            local good = data.RewardData.Value > 0
            local expected = data.ObjectData.Id
            local character = assert(entities:FindCharacter(entry.owner), 'Recipient unavailable')
            local pocket = character:GetInventoryEntityId()
            assert(pocket and pocket.Value > 0, 'No personal inventory')
            pocketContents(pocket)
            local context = inzoi.FB2ScriptContext(entry.owner, key, inzoi.EB1ScriptReason.Interaction)
            local command = inzoi.FB1Execute()
            command.BaseObject = inzoi.EB1BaseObject.Target
            command.Command = inzoi.EB1ExecuteType.OpenGiftBox
            local before = entities:GetLastEntityId()
            inzoi.FB2Script_Relationship.Execute_OpenGiftBox(context, command)
            local remaining = gifts:FindOwnedGifts(entry.owner)
            for _, item in ipairs(remaining and remaining.EntityIds or {}) do
                assert(item.Value ~= entry.id, 'Gift still registered')
            end
            opened = opened + 1
            local saved, reason = pcall(function()
                local item = giftItem(entities, entry.owner, before, expected)
                storeGift(character, pocket, item)
            end)
            if saved then
                stored = stored + 1
            else
                blocked[entry.owner.Value] = true
                print('[ZoiPop] Gift storage failed, owner=' .. tostring(entry.owner.Value)
                    .. ' box=' .. tostring(entry.id) .. ' ' .. tostring(reason))
            end
            fanReaction(entry.owner, good)
        end)
        if not ok then print('[ZoiPop] Fan gift ' .. tostring(entry.id) .. ': ' .. tostring(err)) end
    end
    return tostring(opened) .. '_' .. tostring(#pending - opened) .. '_' .. tostring(stored)
end

---@param self table
---@param kind string|FB2Character
---@param token string
---@param content string|nil
function M.on_lua_message(self, kind, token, content)
    if type(kind) ~= 'string' then kind, token = token, content end
    if type(token) ~= 'string' then return end
    local action, id, stamp = token:match('^(%a+)_(%d+)_(%d+)$')
    local target, recipients, price
    if kind == 'ZoiPop.Community' then
        action, id, stamp, target = token:match('^(%a+)_(%d+)_(%d+)_(%d+)$')
        if action ~= 'community' and action ~= 'communitycache' then return end
        id = tonumber(id)
        if id ~= self.zoiId or not inzoi.entity.is_possessed(id) or token == lastCommunityToken then return end
        lastCommunityToken = token
        -- Route through the possessed Zoi. Other authors come from the public SNS list.
        local targetId = tonumber(target)
        local ok, result = pcall(communityFeeds, targetId == id and self.owner or nil, targetId)
        if not ok then print('[ZoiPop] Community read failed: ' .. tostring(result)) end
        local value = token .. '_' .. (ok and result or 'failed')
        if action == 'communitycache' then
            inzoi.message.send_to_client(id, 'ZoiPop.CommunityReply', value)
        else
            inzoi.message.send_to_client(id, 'zoipop_community_reply', '{"value":' .. quoteJSON(value) .. '}')
        end
        return
    elseif kind == 'ZoiPop.GoodsSale' and token:match('^sale_%d+_%d+_probe$') then
        id, stamp = token:match('^sale_(%d+)_(%d+)_probe$')
        action = 'probe'
    elseif kind == 'ZoiPop.GoodsSale' then
        action, id, stamp, price, recipients = token:match('^(sale)_(%d+)_(%d+)_(%d+)_(%d[%d_]*)$')
        if not recipients then return end
    elseif kind == 'ZoiPop.OpenFanGifts' then
        action, id, stamp, recipients = token:match('^(gifts)_(%d+)_(%d+)_(%d[%d_]*)$')
        if not recipients then return end
    elseif kind == 'ZoiPop.ChangeMember' then
        action, id, stamp, target = token:match('^(%a+)_(%d+)_(%d+)_(%d+)_%d+_%d+$')
        if action ~= 'remove' then return end
        target = tonumber(target)
    elseif not ((action == 'stage' and kind == 'ZoiPop.OpenNewSong') or
            (action == 'vacancy' and kind == 'ZoiPop.CheckVacancy') or
            (action == 'recruit' and kind == 'ZoiPop.OpenRecruit') or
            (action == 'retire' and kind == 'ZoiPop.LeaveIdolTeam') or
            (action == 'disband' and kind == 'ZoiPop.DisbandIdolTeam') or
            (action == 'rename' and kind == 'ZoiPop.OpenTeamRename')) then return end
    print('[ZoiPop] B2 received ' .. token)
    if not id or token == lastToken then return end
    id = tonumber(id)
    lastToken = token
    local saleStarted = false
    local ok, err = pcall(function()
        local age = os.time() - math.floor(tonumber(stamp) / 1000)
        assert(age >= 0 and age <= 3, 'Expired request')
        local actor = inzoi.FB2ControllerSystem.GetPossessEntityId()
        assert(actor and actor.Value == id and inzoi.entity.is_possessed(id), 'Controlled Zoi changed')
        if action == 'probe' then
            assert(type(require('GoodsSale').settle) == 'function', 'GoodsSale unavailable')
            return 'ready'
        end
        if action == 'sale' then
            local settle = require('GoodsSale').settle
            saleStarted = true
            return settle(actor, tonumber(price), recipients)
        end
        if recipients then return openFanGifts(actor, recipients) end
        if action == 'vacancy' or action == 'recruit' then
            if not hasVacancy(actor) then return 'full' end
            if action == 'vacancy' then return 'available' end
        end
        if target then
            removeMember(actor, target)
        else
            executeAction(actor, action)
        end
    end)
    local status = ok and (err or 'sent') or (action == 'sale' and not saleStarted and 'unpaid' or 'failed')
    local reply = token .. '_' .. status
    print('[ZoiPop] B2 reply ' .. reply .. (ok and '' or ' ' .. tostring(err)))
    -- Send directly to the phone even if the B1 character is not bound.
    local sent, reason = pcall(inzoi.message.send_to_client, id, 'zoipop_reply',
        '{"value":"' .. reply .. '"}')
    if not sent then print('[ZoiPop] UI reply failed: ' .. tostring(reason)) end
    inzoi.message.send_to_client(id, 'ZoiPop.StageReply', reply)
end

return M
