var zoiPopReady = ZoiPopI18n.initialize().then(function () {
    'use strict';

    var content = wf.content;
    var renderLoading = window.mountZoiPopLoading(content);
    var manageLoading = false;
    var communityLoading = null;

    function setManageLoading(value) {
        manageLoading = value;
        renderLoading(manageLoading || !!communityLoading, communityLoading);
    }

    function setCommunityLoading(details) {
        communityLoading = details;
        renderLoading(manageLoading || !!communityLoading, communityLoading);
    }

    var activeIconSuffix = '-on.png?v=a9fce7';
    var positions = {
        'lead-vocal': '리드 보컬',
        'sub-vocal': '서브 보컬',
        'lead-dancer': '리드 댄서',
        'sub-dancer': '서브 댄서',
        'rapper': '래퍼',
        'all-rounder': '올라운더',
        'producer': '프로듀서'
    };
    var defaultPosition = 'all-rounder';

    content.innerHTML = `
        <div class="zoipop-app">
            <div class="topline">
                <img class="zoipop-logo" src="resources/zoipop-logo.png?v=5428fbd5" alt="ZoiPop">
                <button class="back-button" id="phone-back" type="button" aria-label="${ZoiPopText('뒤로 가기')}">‹</button>
            </div>
            <section class="profile">
                <div class="avatar" id="avatar">
                    <img src="resources/avatar-default.png" alt="">
                </div>
                <div class="person">
                    <div class="person-name" id="zoi-name">
                        <span id="zoi-display-name">${ZoiPopText('불러오는 중...')}</span>
                        <div class="profile-position">
                            <button id="zoi-position" type="button" aria-label="${ZoiPopText('개인 포지션')}" aria-expanded="false" aria-controls="zoi-position-options" disabled>
                                <span id="zoi-position-label">${ZoiPopText(positions[defaultPosition])}</span>
                            </button>
                            <div id="zoi-position-options" role="group" aria-label="${ZoiPopText('개인 포지션')}" style="display:none">
                                ${Object.keys(positions).map(function (key) {
                                    return `<button type="button" data-position="${key}">${ZoiPopText(positions[key])}</button>`;
                                }).join('')}
                            </div>
                        </div>
                    </div>
                    <div class="person-stats" id="zoi-stats">${ZoiPopText('명성: —, 평판: —')}</div>
                    <div class="team-row">
                        <div class="team-labels">
                            <div class="team-caption">${ZoiPopText('활동 팀')}</div>
                            <div class="team-name" id="team-name">${ZoiPopText('팀 정보를 확인하고 있습니다')}</div>
                            <div class="team-fame" id="team-fame">${ZoiPopText('팀 평균 명성: ')}—</div>
                            <div class="team-fandom-name" id="team-fandom-name">
                                <label for="team-fandom-input">${ZoiPopText('팬덤명:')}</label>
                                <input id="team-fandom-input" type="text" maxlength="10" disabled>
                            </div>
                        </div>
                        <button class="refresh" id="refresh" type="button" aria-label="${ZoiPopText('새로고침')}">↻</button>
                    </div>
                    <div class="notice" id="profile-notice" role="status" aria-live="polite"></div>
                </div>
            </section>
            <main id="idol-manage-page"></main>
            <main id="fan-manage-page" style="display:none"></main>
            <main id="goods-page" style="display:none"></main>
            <main id="community-page" style="display:none" aria-label="${ZoiPopText('팬 커뮤')}"></main>
            <div class="page-scrollbar" aria-hidden="true"><div class="page-thumb"></div></div>
            <nav class="bottom-nav" aria-label="${ZoiPopText('메뉴')}">
                <div class="nav-slot nav-idol">
                    <button type="button" class="nav-item" aria-label="${ZoiPopText('아이돌 관리')}" aria-controls="idol-manage-page" aria-current="page">
                        <img class="nav-icon" src="resources/nav-idol${activeIconSuffix}" alt="">
                    </button>
                    <div class="nav-tooltip" aria-hidden="true">${ZoiPopText('아이돌 관리')}</div>
                </div>
                <div class="nav-slot nav-fans">
                    <button type="button" class="nav-item" aria-label="${ZoiPopText('팬 관리')}" aria-controls="fan-manage-page">
                        <img class="nav-icon" src="resources/nav-fans-off.png" alt="">
                    </button>
                    <div class="nav-tooltip" aria-hidden="true">${ZoiPopText('팬 관리')}</div>
                </div>
                <div class="nav-slot nav-goods">
                    <button type="button" class="nav-item" aria-label="${ZoiPopText('굿즈')}" aria-controls="goods-page">
                        <img class="nav-icon" src="resources/nav-goods-off.png" alt="">
                    </button>
                    <div class="nav-tooltip" aria-hidden="true">${ZoiPopText('굿즈')}</div>
                </div>
                <div class="nav-slot nav-community">
                    <button type="button" class="nav-item" aria-label="${ZoiPopText('팬 커뮤')}" aria-controls="community-page">
                        <img class="nav-icon" src="resources/nav-community-off.png" alt="">
                    </button>
                    <div class="nav-tooltip" aria-hidden="true">${ZoiPopText('팬 커뮤')}</div>
                </div>
            </nav>
        </div>
    `;

    content.querySelectorAll('.nav-slot').forEach(function (slot) {
        var button = slot.querySelector('.nav-item');
        var icon = slot.querySelector('.nav-icon');
        icon.addEventListener('error', function () {
            var src = icon.getAttribute('src');
            if (src.indexOf('?') !== -1) icon.setAttribute('src', src.split('?')[0]);
        });
        var tooltip = slot.querySelector('.nav-tooltip');
        function showTooltip() { tooltip.style.display = 'block'; }
        function hideTooltip() { tooltip.style.display = 'none'; }
        slot.addEventListener('mouseenter', showTooltip);
        slot.addEventListener('mouseleave', hideTooltip);
        button.addEventListener('focus', showTooltip);
        button.addEventListener('blur', hideTooltip);
        window.addEventListener('blur', hideTooltip);
    });

    var hoveredButton = null;
    function updateButtonHover(event) {
        var target = event && event.target;
        var next = target && target.classList && !target.disabled &&
            (target.classList.contains('concert-button') ||
             target.classList.contains('community-ai-action') ||
             target.id === 'goods-load' ||
             target.classList.contains('confirm-button')) ? target : null;
        if (next === hoveredButton) return;
        if (hoveredButton) hoveredButton.classList.remove('is-hovered');
        hoveredButton = next;
        if (next) next.classList.add('is-hovered');
    }

    content.addEventListener('mouseover', updateButtonHover);
    content.addEventListener('mousemove', updateButtonHover);
    content.addEventListener('mouseleave', function () { updateButtonHover(null); });
    window.addEventListener('blur', function () { updateButtonHover(null); });

    function mountProfile() {
        var nameEl = content.querySelector('#zoi-display-name');
        var positionEl = content.querySelector('#zoi-position');
        var positionLabel = content.querySelector('#zoi-position-label');
        var positionMenu = content.querySelector('#zoi-position-options');
        var positionButtons = positionMenu.querySelectorAll('[data-position]');
        var statsEl = content.querySelector('#zoi-stats');
        var teamEl = content.querySelector('#team-name');
        var teamFameEl = content.querySelector('#team-fame');
        var fandomEl = content.querySelector('#team-fandom-input');
        var button = content.querySelector('#refresh');
        var positionId = null;
        var fandomKey = null;

        function setPositionMenu(open) {
            positionEl.setAttribute('aria-expanded', String(open));
            positionMenu.style.display = open ? 'flex' : 'none';
        }

        function restoreSettings() {
            var saved = wf.state.profile || {};
            var position = saved.positions && saved.positions[positionId];
            if (!Object.prototype.hasOwnProperty.call(positions, position)) position = defaultPosition;
            var label = ZoiPopText(positions[position]);
            positionLabel.textContent = label;
            positionEl.setAttribute('aria-label', ZoiPopText('개인 포지션') + ': ' + label);
            positionButtons.forEach(function (option) {
                option.setAttribute('aria-pressed', String(option.getAttribute('data-position') === position));
            });
            setPositionMenu(false);
            fandomEl.value = saved.fandomNames && saved.fandomNames[fandomKey] || '';
            positionEl.disabled = positionId === null;
            fandomEl.disabled = fandomKey === null;
        }

        positionEl.addEventListener('click', function () {
            if (positionId !== null) setPositionMenu(positionEl.getAttribute('aria-expanded') !== 'true');
        });
        positionButtons.forEach(function (option) {
            option.addEventListener('click', function () {
                if (positionId === null) return;
                var saved = wf.state.profile || (wf.state.profile = {});
                var savedPositions = saved.positions || (saved.positions = {});
                savedPositions[positionId] = option.getAttribute('data-position');
                restoreSettings();
                positionEl.focus();
            });
        });
        content.addEventListener('click', function (event) {
            if (!positionEl.parentNode.contains(event.target)) setPositionMenu(false);
        });
        positionEl.parentNode.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape' || positionEl.getAttribute('aria-expanded') !== 'true') return;
            setPositionMenu(false);
            positionEl.focus();
        });

        fandomEl.addEventListener('input', function () {
            if (fandomKey === null) return;
            if (fandomEl.value.length > 10) fandomEl.value = fandomEl.value.slice(0, 10);
            var saved = wf.state.profile || (wf.state.profile = {});
            var fandomNames = saved.fandomNames || (saved.fandomNames = {});
            if (fandomEl.value) fandomNames[fandomKey] = fandomEl.value;
            else delete fandomNames[fandomKey];
        });

        function getTeamDisplayName(team) {
            var data = team.teamName || team.TeamName || {};
            var customName = String(data.customName || data.CustomName || '').trim();
            return customName || ZoiPopText('팀 이름 미설정');
        }

        var policies;
        function loadPolicies(api) {
            if (!policies) {
                policies = Promise.all(['Fame', 'Career'].map(function (alias) {
                    return api.cli('data.asset_get', { alias: alias }).catch(function (error) {
                        console.warn('[ZoiPop] 등급 기준 조회 실패', alias, error);
                        return {};
                    });
                }));
            }
            return policies;
        }

        function stageRank(records) {
            var last = records && records[records.length - 1];
            if (!last) return '';
            var grade = last.grade === undefined ? last.Grade : last.grade;
            var ranks = ['', 'F', 'C', 'B', 'A', 'S'];
            var rank = ranks[grade] || String(grade).split('::').pop();
            return ranks.indexOf(rank) > 0 ? rank : '';
        }

        async function teamStats(ids, records, api) {
            var components = ids.map(function (id) {
                return api.cli('entity.reflect', { entity_id: id, component: 'FB2FameComponent' })
                    .catch(function (error) {
                        console.warn('[ZoiPop] 명성 조회 실패', id, error);
                        return null;
                    });
            });
            var assets = await loadPolicies(api);
            var members = await Promise.all(components);
            var fame = assets[0] || {};
            var career = assets[1] || {};
            // ModKit defaults for builds where data.asset_get is unavailable.
            var starts = fame.fameLevelPolicies ? fame.fameLevelPolicies.map(function (row) {
                return row.startFamePoint;
            }) : [0, 60, 200, 300, 1000, 1300];
            var levels = members.map(function (member) {
                if (!member) return null;
                var points = member.famePoint === undefined ? member.FamePoint : member.famePoint;
                if (!Number.isFinite(points)) return null;
                var level = 0;
                while (level + 1 < starts.length && points >= starts[level + 1]) level++;
                var progress = level + 1 < starts.length
                    ? (points - starts[level]) / (starts[level + 1] - starts[level]) : 0;
                return { level: level, score: level + progress };
            });
            var tier = null;
            var averageFame = null;
            if (levels.length && levels.every(Boolean)) {
                var average = levels.reduce(function (sum, item) { return sum + item.level; }, 0) / levels.length;
                tier = average >= (career.idolTeamTierFirstThreshold || 4) ? 1
                    : average >= (career.idolTeamTierSecondThreshold || 2) ? 2 : 3;
                averageFame = levels.reduce(function (sum, item) { return sum + item.score; }, 0) / levels.length;
            }
            return { members: members, levels: levels, fame: fame, tier: tier, averageFame: averageFame, rank: stageRank(records) };
        }

        var statsRequest = 0;
        async function loadStats(entityId, team, api) {
            var request = ++statsRequest;
            statsEl.textContent = ZoiPopText('명성: —, 평판: —');
            teamFameEl.textContent = ZoiPopText('팀 평균 명성: ') + '—';
            positionId = entityId || null;
            fandomKey = team && team.supported && Number.isSafeInteger(team.teamId) && team.teamId >= 0
                ? team.careerId + ':' + team.teamId : null;
            restoreSettings();
            if (!entityId) return;
            var ids = team.supported ? team.ids : [entityId];
            var stats = await teamStats(ids, team.performanceRecords, api);
            if (request !== statsRequest) return;
            var fame = stats.fame;
            var members = stats.members;
            var levels = stats.levels;
            var index = ids.indexOf(entityId);
            var actor = members[index] || {};
            var rep = actor.reputationPoint === undefined ? actor.ReputationPoint : actor.reputationPoint;
            var standing = '—';
            if (Number.isFinite(rep)) {
                var ratios = fame.reputationMagnitudePolicies;
                var ratio = Math.fround(Math.abs(rep) / (fame.maxReputationPoint || 180));
                var magnitude = ratio >= (ratios ? ratios[2].minMagnitudeRatio : 0.6) ? 2
                    : ratio >= (ratios ? ratios[1].minMagnitudeRatio : 0.2) ? 1 : 0;
                standing = [ZoiPopText('악명'), ZoiPopText('악평'), ZoiPopText('무난함'), ZoiPopText('호평'), ZoiPopText('선망')][2 + Math.sign(rep) * magnitude];
            }
            statsEl.textContent = ZoiPopText('명성: ') + (levels[index] ? levels[index].score.toFixed(1) : '—') + ZoiPopText(', 평판: ') + standing;
            if (!team.supported) return;
            if (stats.averageFame !== null) {
                teamFameEl.textContent = ZoiPopText('팀 평균 명성: ') + stats.averageFame.toFixed(1);
            }
            var labels = [];
            if (stats.tier) labels.push(ZoiPopI18n.isEnglish ? 'Tier ' + stats.tier : stats.tier + '군');
            if (stats.rank) labels.push(ZoiPopI18n.isEnglish ? 'Rank ' + stats.rank : stats.rank + '랭크');
            teamEl.textContent = team.teamName + (labels.length ? ' (' + labels.join(' ') + ')' : '');
        }

        function renderCharacter(character, teamName, isLeader) {
            var displayName = String(character && character.name || '').trim();
            if (!displayName) displayName = ZoiPopText('현재 선택된 조이');
            nameEl.textContent = displayName + (isLeader ? ZoiPopText(' (리더)') : '');
            teamEl.textContent = teamName;
            return displayName;
        }

        return { button: button, render: renderCharacter, loadStats: loadStats, teamStats: teamStats,
            teamName: getTeamDisplayName, restoreSettings: restoreSettings };
    }

    var root = wf.root;
    var closeTimer;
    var phoneWatch;

    function resetPhoneLayout() {
        [
            '--phone-top', '--phone-right', '--phone-back-size',
            '--phone-frame-width', '--phone-app-width', '--phone-app-height'
        ].forEach(function (property) {
            root.style.removeProperty(property);
        });
    }

    async function alignPhone(watch, result, phone) {
        var screen = result.screen;
        if (!screen || !screen[0] || !screen[1]) return;
        var key = [screen[0], screen[1], result.dpi_scale, phone.rect].join('/');
        if (watch.layout === key && Date.now() < watch.nextMeasure) return;
        watch.layout = key;
        watch.nextMeasure = Date.now() + 1000;

        var matches = await ZoiPopI18n.cli('ui.find', {
            window: 'Smartphone', name: 'Close'
        });
        if (phoneWatch !== watch || !Array.isArray(matches)) return;
        var close = matches.find(function (item) {
            var rect = item.rect;
            return rect && rect.length === 4 && rect.every(Number.isFinite) &&
                rect[2] > 0 && rect[3] > 0 && Math.abs(rect[2] - rect[3]) <= rect[3] * .2 &&
                // Ignore other close buttons outside the phone's top-right area.
                rect[0] + rect[2] / 2 >= screen[0] * .75 &&
                rect[1] >= screen[1] * .03 && rect[1] <= screen[1] * .35;
        });
        if (!close) {
            resetPhoneLayout();
            return;
        }

        // The phone extends left and down from the native close button.
        // Reference capture: 40px button, 358px body, 731px content height.
        var rect = close.rect;
        var size = rect[3];
        var right = rect[0] + rect[2] / 2 + size / 2;
        var top = rect[1] + size;
        var width = size * 358 / 40;
        var height = size * 731 / 40;
        var frame = width + size * .1;
        if (right < frame || right > screen[0] ||
            top + height > screen[1] || height < screen[1] * .3) {
            resetPhoneLayout();
            return;
        }

        function horizontal(px) { return (px / screen[0] * 100) + 'vw'; }
        function vertical(px) { return (px / screen[1] * 100) + 'vh'; }
        root.style.setProperty('--phone-top', vertical(rect[1]));
        root.style.setProperty('--phone-right', horizontal(screen[0] - right));
        root.style.setProperty('--phone-back-size', vertical(size));
        root.style.setProperty('--phone-frame-width', horizontal(frame));
        root.style.setProperty('--phone-app-width', horizontal(width));
        root.style.setProperty('--phone-app-height', vertical(height));
        // Recheck once after the opening animation settles.
        if (!watch.measured) watch.nextMeasure = 0;
        watch.measured = true;
    }

    window.addEventListener('resize', function () {
        if (phoneWatch) phoneWatch.layout = null;
    });

    function stopPhoneWatch() {
        if (phoneWatch) clearTimeout(phoneWatch.timer);
        phoneWatch = null;
    }

    function watchPhone() {
        stopPhoneWatch();
        var watch = phoneWatch = { misses: 0 };

        async function checkPhone() {
            try {
                var result = await ZoiPopI18n.cli('ui.list_windows');
                if (phoneWatch !== watch) return;
                if (result && Array.isArray(result.windows)) {
                    var phone = result.windows.find(function (item) {
                        return item.ui_type === 'Smartphone' || item.window === 'Smartphone';
                    });
                    // A newly opened UMG window can be missing for its first frame.
                    watch.misses = phone ? 0 : watch.misses + 1;
                    if (phone) {
                        await alignPhone(watch, result, phone);
                        if (phoneWatch !== watch) return;
                    }
                    if (watch.misses >= 2) {
                        closePhoneApp();
                        return;
                    }
                }
            } catch (error) {
                // A failed query gives no information about the phone.
                if (phoneWatch !== watch) return;
                watch.misses = 0;
            }
            watch.timer = setTimeout(checkPhone, watch.misses ? 80 : 250);
        }

        checkPhone();
    }

    function openPhoneApp() {
        clearTimeout(closeTimer);
        resetPhoneLayout();
        root.classList.remove('phone-closing');
        root.classList.add('phone-opening');
        watchPhone();
        var page = active;
        Promise.resolve(page.refresh()).then(function () {
            if (page !== community && active !== community) return community.onAppOpen();
        });
    }

    function closePhoneApp() {
        if (root.classList.contains('phone-closing')) return;
        stopPhoneWatch();
        if (confirmation.isOpen) confirmation.setConfirmation(null);
        if (active === community) community.stop();
        root.classList.remove('phone-opening');
        root.classList.add('phone-closing');
        // Cohtml에서 animationend가 누락돼도 홈으로 복귀한다.
        closeTimer = setTimeout(finishClose, 220);
    }

    function finishClose() {
        if (!root.classList.contains('phone-closing')) return;
        clearTimeout(closeTimer);
        engine.call('_uimod_request', JSON.stringify({ type: 'view', action: 'hide', promiseId: 0 }));
    }

    root.addEventListener('animationend', function (event) {
        if (event.target !== root) return;
        if (event.animationName === 'phone-open') root.classList.remove('phone-opening');
        if (event.animationName === 'phone-close') finishClose();
    });

    var confirmation = window.mountZoiPopConfirmMessage(content.querySelector('.zoipop-app'));
    var profile = mountProfile();
    var profileCard = content.querySelector('.zoipop-app > .profile');
    var communityPage = content.querySelector('#community-page');
    var backButton = document.getElementById('phone-back');
    var manage = window.mountZoiPopManage(content.querySelector('#idol-manage-page'), profile,
        setManageLoading, onPossessed, resumeSwitch, confirmation, closePhoneApp);
    backButton.addEventListener('click', function () {
        if (confirmation.isOpen || goods.busy) return;
        if (active === community && community.back()) return;
        if (!goods.back()) manage.back();
    });
    var fan = window.mountZoiPopFan(content.querySelector('#fan-manage-page'), manage.api);
    var goods = window.mountZoiPopGoods(content.querySelector('#goods-page'), manage.api, resumeSwitch);
    var community = window.mountZoiPopCommunity(communityPage, manage.api, setCommunityFanDetail, setCommunityLoading);
    var restoreAppState = window._onStateLoaded;
    window._onStateLoaded = function (state) {
        profile.restoreSettings();
        restoreAppState(state);
    };
    var pages = { 'idol-manage-page': manage, 'fan-manage-page': fan, 'goods-page': goods, 'community-page': community };
    mountPageScrollbar();

    function setCommunityFanDetail(open) {
        if (communityPage.style.display === 'none') return;
        profileCard.style.display = open ? 'none' : '';
        backButton.setAttribute('aria-label', ZoiPopText(open ? '게시글 목록으로' : '뒤로 가기'));
    }

    function mountPageScrollbar() {
        var track = content.querySelector('.page-scrollbar');
        var thumb = track.querySelector('.page-thumb');
        var areas = content.querySelectorAll('#idol-manage-page, #fan-manage-page, #community-page, .goods-scroll');
        var area, travel, range, drag;
        var lastLayout = '';

        function update() {
            if (document.hidden) return;
            area = null;
            for (var i = 0; i < areas.length; i++) {
                if (areas[i].clientHeight && areas[i].scrollHeight > areas[i].clientHeight) {
                    area = areas[i];
                    break;
                }
            }
            if (!area) {
                if (lastLayout) track.style.display = 'none';
                lastLayout = '';
                drag = null;
                return;
            }
            var height = area.clientHeight;
            var top = area.getBoundingClientRect().top - content.getBoundingClientRect().top;
            var layout = [top, height, area.scrollHeight, area.scrollTop].join('/');
            if (layout === lastLayout) return;
            lastLayout = layout;
            var size = Math.min(height, Math.max(24, height * height / area.scrollHeight));
            range = area.scrollHeight - height;
            travel = height - size;
            track.style.display = 'block';
            track.style.top = top + 'px';
            track.style.height = height + 'px';
            thumb.style.height = size + 'px';
            thumb.style.top = (travel * area.scrollTop / range) + 'px';
        }

        track.addEventListener('wheel', function (event) {
            if (area) area.scrollTop += event.deltaY;
            update();
        });
        track.addEventListener('mousedown', function (event) {
            if (!area || !travel || event.button !== 0) return;
            event.preventDefault();
            if (event.target !== thumb) {
                area.scrollTop += event.clientY < thumb.getBoundingClientRect().top ? -area.clientHeight : area.clientHeight;
                update();
                return;
            }
            drag = { area: area, y: event.clientY, top: area.scrollTop };
        });
        document.addEventListener('mousemove', function (event) {
            if (!drag || drag.area !== area || !travel) return;
            area.scrollTop = drag.top + (event.clientY - drag.y) * range / travel;
            update();
        });
        function release() { drag = null; }
        document.addEventListener('mouseup', release);
        window.addEventListener('blur', release);
        areas.forEach(function (element) { element.addEventListener('scroll', update); });
        // 비동기 목록 갱신과 굿즈 폼 전환은 scroll 이벤트 없이도 높이가 바뀐다.
        window.setInterval(update, 200);
        update();
    }
    var tabs = content.querySelectorAll('.nav-item[aria-controls]');
    var active = manage;
    var pendingZoi = null;
    var switchTimer;
    var switchVersion = 0;

    function onPossessed(entityId) {
        if (entityId > 0 && community) community.selectionChanged(entityId);
        switchVersion++;
        pendingZoi = entityId > 0 ? entityId : 0;
        resumeSwitch();
    }

    function resumeSwitch() {
        if (pendingZoi === null) return;
        clearTimeout(switchTimer);
        switchTimer = setTimeout(applySwitch, 100);
    }

    async function applySwitch() {
        if (pendingZoi === null || document.hidden || manage.refreshingOrActing || fan.busy || goods.busy) return;
        var version = switchVersion;
        var id = pendingZoi;
        if (!id) {
            try {
                id = await manage.api.getPossessedEntityId();
            } catch (error) {
                if (version === switchVersion) pendingZoi = null;
                return;
            }
        }
        if (version !== switchVersion || manage.refreshingOrActing || fan.busy || goods.busy) return;
        pendingZoi = null;
        if (id !== manage.displayedId) {
            community.selectionChanged(id);
            active.refresh(id);
        }
        else if (active === community) community.resume();
    }

    // Also handle clients without the Lua event bridge when the user returns to the app.
    function checkSelection() {
        if (document.hidden) return;
        if (pendingZoi === null) onPossessed(0);
        else resumeSwitch();
    }
    window.addEventListener('focus', checkSelection);
    document.addEventListener('visibilitychange', checkSelection);
    document.getElementById('app-root').addEventListener('mouseenter', checkSelection);

    profile.button.addEventListener('click', function () { active.refresh(); });
    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            if (manage.busy || fan.busy || goods.busy || tab.getAttribute('aria-current') === 'page') return;
            if (active === community) {
                community.stop();
                setCommunityFanDetail(false);
            }
            goods.back();
            tabs.forEach(function (item) {
                var selected = tab === item;
                item.setAttribute('aria-current', selected ? 'page' : 'false');
                var icon = item.querySelector('.nav-icon');
                var base = icon.getAttribute('src').split('?')[0].replace(/-(?:on|off)\.png$/, '');
                icon.setAttribute('src', base + (selected ? activeIconSuffix : '-off.png'));
                content.querySelector('#' + item.getAttribute('aria-controls')).style.display = selected ? '' : 'none';
            });
            active = pages[tab.getAttribute('aria-controls')];
            active.refresh();
        });
    });

    return openPhoneApp;
});

// Register immediately so a phone activation during language lookup is retained.
if (window.inzoi && inzoi.trigger && typeof inzoi.trigger.onActivated === 'function') {
    inzoi.trigger.onActivated(function () { zoiPopReady.then(function (open) { open(); }); });
} else {
    zoiPopReady.then(function (open) { open(); });
}
