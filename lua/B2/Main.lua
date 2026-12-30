--  -- B2 Main (global simulation script)
-- Runs once when the simulation starts; destroyed when it ends.

local M = {}
local receiver
local moduleName = 'IdolExtension_6F460B94_StageConfig'
local previousId
local attachedId
local elapsed = 0
local attempted = false

local function detach()
    if not attachedId then return end
    local manager = inzoi.getB2Manager('FB2EntityManager')
    local old = manager and manager:FindCharacter(attachedId)
    if old and old:HasLuaModule(moduleName) then
        old:RemoveLuaModule(moduleName)
    end
    attachedId = nil
end

-- A preview can start after the controlled character has already spawned.
local function ensureReceiver()
    local entityId = inzoi.FB2ControllerSystem.GetPossessEntityId()
    local id = entityId and entityId.Value
    if id ~= previousId then
        detach()
        previousId = id
        -- Reuse the receiver's existing change detection when a Zoi missed the hook.
        if id and id > 0 then receiver.notifyPossessed(id) end
        attempted = false
        return
    end
    if not id or id <= 0 or attempted then return end
    if receiver.isBound(id) then
        print('[ZoiPop] B2 receiver ready ' .. tostring(id))
        attempted = true
        return
    end
    local manager = inzoi.getB2Manager('FB2EntityManager')
    local owner = manager and manager:FindCharacter(entityId)
    if not owner or not inzoi.entity.is_possessed(id) then return end
    attempted = true
    if not owner:HasLuaModule(moduleName) then
        print('[ZoiPop] B2 attaching StageConfig ' .. tostring(id))
        owner:AddLuaModule(moduleName, 'StageConfig')
        if owner:HasLuaModule(moduleName) then attachedId = owner:GetEntityId() end
    end
end

function M.on_begin()
    print('[ZoiPop] B2 Main loaded')
    local ok, result = pcall(require, 'StageConfig')
    if ok and type(result) == 'table' and type(result.isBound) == 'function' then
        receiver = result
    else
        print('[ZoiPop] B2 StageConfig import failed: ' .. tostring(result))
    end
end

---@param selfOrDelta table|number
---@param dt number|nil
function M.on_tick(selfOrDelta, dt)
    if not receiver then return end
    elapsed = elapsed + (dt or selfOrDelta)
    if elapsed < 0.5 then return end
    elapsed = 0
    local ok, err = pcall(ensureReceiver)
    if not ok then
        receiver = nil
        print('[ZoiPop] B2 receiver setup failed: ' .. tostring(err))
    end
end

function M.on_end()
    local ok, err = pcall(detach)
    if not ok then print('[ZoiPop] B2 detach failed: ' .. tostring(err)) end
    receiver, previousId, attempted = nil, nil, false
end

return M
