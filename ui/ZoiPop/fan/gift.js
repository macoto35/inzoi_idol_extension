window.ZoiPopFanSections.gift = {
    mount: function (main, api) {
        'use strict';

        var button = main.querySelector('#gift-open');
        var notice = main.querySelector('#gift-notice');
        var opening = false;

        function report(message, kind) {
            notice.className = 'notice ' + (kind || '');
            notice.textContent = message;
        }

        async function openGifts() {
            var actor = await api.getPossessedEntityId();
            var team = await api.readTeamInfo(actor);
            if (!team.supported) throw new Error(team.error);
            var household = await api.cli('household.get_members');
            var ids = household.members.map(function (member) {
                return api.idValue(member.entity_id);
            }).filter(function (id) {
                return Number.isSafeInteger(id) && id > 0 && team.ids.indexOf(id) >= 0;
            });
            if (ids.indexOf(actor) < 0) throw new Error(ZoiPopText('현재 가구와 팀 정보를 다시 확인해 주세요.'));

            var token = 'gifts_' + actor + '_' + Date.now() + '_' + ids.join('_');
            var value = await api.sendRequest(token, 5000);
            if (value) {
                var result = /^(\d+)_(\d+)_(\d+)$/.exec(value.slice(token.length + 1));
                if (!result) throw new Error(ZoiPopText('팬 선물을 확인하지 못했습니다. 현재 조이와 가구를 확인해 주세요.'));
                var opened = Number(result[1]);
                var failed = Number(result[2]);
                var stored = Number(result[3]);
                if (failed || stored !== opened) {
                    var summary = [ZoiPopText('개인 가방 수납 ') + stored + ZoiPopText('개')];
                    if (opened > stored) summary.push(ZoiPopText('개봉 후 수납 미확인 ') + (opened - stored) + ZoiPopText('개'));
                    if (failed) summary.push(ZoiPopText('개봉 미확인 ') + failed + ZoiPopText('개'));
                    report(summary.join(' · '), 'error');
                }
                else if (opened) report(ZoiPopText('팬 선물 ') + stored + ZoiPopText('개를 개봉해 각자 가방에 넣었습니다.'), 'success');
                else report(ZoiPopText('개봉할 팬 선물이 없습니다.'));
                return;
            }
            throw new Error(ZoiPopText('개봉 결과를 받지 못했습니다. 선물 상태를 확인해 주세요.'));
        }

        button.addEventListener('click', async function () {
            if (button.disabled || !api.beginAction()) return;
            opening = true;
            try {
                button.disabled = true;
                report(ZoiPopText('팀원들의 팬 선물을 확인하고 있습니다.'));
                await openGifts();
            } catch (error) {
                report(api.errorText(error), 'error');
            } finally {
                opening = false;
                button.disabled = false;
                api.endAction();
            }
        });
        return {
            get busy() { return opening; },
            refresh: function () { if (!button.disabled) report(''); }
        };
    }
};
