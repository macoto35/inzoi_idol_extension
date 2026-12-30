local M = {}

-- Resolve everyone before crediting any household. Keep the member order for remainders.
function M.settle(actor, price, recipients)
    -- The sale total is fixed at registration, even if members later leave.
    assert(price >= 1 and price <= 250, 'Invalid goods price')
    local entities = inzoi.getB2Manager('FB2EntityManager')
    local seen, members, households, payouts = {}, {}, {}, {}
    for value in recipients:gmatch('%d+') do
        local id = tonumber(value)
        assert(id > 0 and not seen[id] and #members < 5, 'Invalid goods recipient')
        seen[id] = true
        local key = inzoi.FB1EntityId()
        key.Value = id
        local character = assert(entities:FindCharacter(key), 'Missing goods recipient')
        local household = character:GetHouseholdEntityId()
        assert(household and household.Value > 0 and entities:FindHousehold(household), 'Missing household')
        local entry = households[household.Value]
        if not entry then
            entry = { owner = character:GetEntityId(), amount = 0 }
            households[household.Value] = entry
            payouts[#payouts + 1] = entry
        end
        members[#members + 1] = entry
    end
    assert(#members > 0, 'No goods recipients')
    for index, entry in ipairs(members) do
        entry.amount = entry.amount + math.floor(price / #members) + (index <= price % #members and 1 or 0)
    end
    for _, entry in ipairs(payouts) do
        if entry.amount > 0 then
            local context = inzoi.FB2ScriptContext(entry.owner, inzoi.EB1ScriptReason.Interaction)
            local command = inzoi.FB1Execute()
            command.BaseObject = inzoi.EB1BaseObject.Self
            command.Command = inzoi.EB1ExecuteType.AddCurrency
            command.S1 = 'Mew'
            command.F1 = entry.amount
            inzoi.FB2Script_Currency.Execute_AddCurrency(context, command)
        end
    end

    -- A notification failure must never invalidate or repeat a completed payment.
    if not seen[actor.Value] then return 'toast' end
    local sent = pcall(function()
        local context = inzoi.FB2ScriptContext(actor, inzoi.EB1ScriptReason.Interaction)
        local command = inzoi.FB1Execute()
        command.BaseObject = inzoi.EB1BaseObject.Self
        command.Command = inzoi.EB1ExecuteType.CustomMobileMessage
        command.S1 = 'Sell_PocketMarket_Complete'
        inzoi.FB2Script_System.Execute_CustomMobileMessage(context, command)
    end)
    return sent and 'sent' or 'toast'
end

return M
