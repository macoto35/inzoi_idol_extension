local M = {}
local reported = false

---@param self table
---@param owner AB1Character
function M.on_begin(self, owner)
    if not reported then
        print('[ZoiPop] B1 StageReply bound')
        reported = true
    end
end

---@param self table
---@param kind string|AB1Character
---@param reply string
---@param content string|nil
function M.on_lua_message(self, kind, reply, content)
    if type(kind) ~= 'string' then kind, reply = reply, content end
    if kind == 'ZoiPop.CommunityReply' and type(reply) == 'string' then
        if not reply:match('^communitycache_%d+_%d+_') then return end
        -- Only the timeout retry uses the mailbox. Preserve spaces and JSON quotes.
        local saved = inzoi.cli.execute_with_params('uimod.cfg_save', {
            mod_id = 'IdolExtension_6F460B94', section = 'ZoiPop', key = 'communityReply', value = reply
        })
        if not saved then print('[ZoiPop] Community reply unavailable') end
        return
    end
    if kind ~= 'ZoiPop.StageReply' or type(reply) ~= 'string' then return end
    local action, status = reply:match('^(%a+)_%d+_%d+_(%a+)$')
    local probeStatus = reply:match('^sale_%d+_%d+_probe_(%a+)$')
    local saleStatus = reply:match('^sale_%d+_%d+_%d+_%d[%d_]*_(%a+)$')
    if probeStatus or saleStatus then
        if probeStatus ~= 'ready' and probeStatus ~= 'failed' and saleStatus ~= 'sent' and
            saleStatus ~= 'toast' and saleStatus ~= 'failed' and saleStatus ~= 'unpaid' then return end
        action, status = 'sale', 'sent'
    elseif reply:match('^gifts_%d+_%d+_%d[%d_]*_%d+_%d+_%d+$') or reply:match('^gifts_%d+_%d+_%d[%d_]*_failed$') then
        action, status = 'gifts', 'sent'
    elseif not action then
        action, status = reply:match('^(%a+)_%d+_%d+_%d+_%d+_%d+_(%a+)$')
        if action ~= 'remove' then return end
    elseif action ~= 'vacancy' and action ~= 'recruit' and action ~= 'stage' and action ~= 'rename'
        and action ~= 'retire' and action ~= 'disband' then return end
    if status ~= 'sent' and status ~= 'failed' and
        not (action == 'vacancy' and status == 'available') and
        not ((action == 'vacancy' or action == 'recruit') and status == 'full') then return end
    local key = action == 'sale' and 'saleReply' or 'reply'
    local ok, message = inzoi.cli.execute('uimod.cfg_save mod_id=IdolExtension_6F460B94 section=ZoiPop key=' .. key .. ' value=' .. reply)
    if ok then
        print('[ZoiPop] B1 reply ' .. reply)
    else
        print('[ZoiPop] B1 reply save failed: ' .. tostring(message))
    end
end

return M
