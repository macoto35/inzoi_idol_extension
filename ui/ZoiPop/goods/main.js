window.mountZoiPopGoods = function (main, api, onIdle) {
    'use strict';

    var profile = main.parentNode.querySelector('.profile');
    var editing = false;
    var busy = false;
    var sales = window.createZoiPopSales(api, updateRows);
    var rules = sales.categories;
    var rows = [];
    var report;
    var fandomReport;
    var draft = null;

    main.innerHTML = `
        <div class="goods-scroll" id="goods-list"></div>
        <div class="goods-scroll" id="goods-form" style="display:none">
            <div class="goods-heading">${ZoiPopText('굿즈 등록')}</div>
            <div class="goods-card">
                <div class="goods-label">${ZoiPopText('카테고리')}</div>
                <button id="goods-category" type="button" aria-expanded="false"></button>
                <div id="goods-options" style="display:none"></div>
                <div class="goods-label">${ZoiPopText('타이틀 ')}<span id="goods-count"></span></div>
                <input id="goods-title" type="text" maxlength="50" aria-label="${ZoiPopText('타이틀')}">
                <div class="goods-label">${ZoiPopText('사진 (선택)')}</div>
                <div class="goods-line">
                    <div id="goods-preview" class="goods-photo"></div>
                    <div class="goods-flex">
                        <div class="goods-file-field">
                            <input id="goods-file" type="text" maxlength="50" aria-label="${ZoiPopText('PNG 파일명')}">
                            <span id="goods-file-example" aria-hidden="true">${ZoiPopText('album.png (최대 50자)')}</span>
                        </div>
                        <button id="goods-load" type="button">${ZoiPopText('사진 불러오기')}</button>
                    </div>
                </div>
                <div class="goods-hint" id="goods-image-note"></div>
                <div class="goods-label" id="goods-price-label">${ZoiPopText('가격')}</div>
                <div class="goods-price-field">
                    <input id="goods-price" type="text" maxlength="2" aria-label="${ZoiPopText('가격')}" disabled>
                </div>
                <div class="goods-hint" id="goods-calculation"></div>
                <div class="goods-label goods-member-heading">${ZoiPopText('적용 멤버')}
                    <button type="button" id="goods-all"></button>
                </div>
                <div id="goods-members"></div>
                <div class="goods-hint" id="goods-period"></div>
            </div>
        </div>
        <div id="goods-notice" role="status"></div>
        <button type="button" class="concert-button" id="goods-submit">${ZoiPopText('＋ 굿즈 등록하기')}</button>
    `;

    function field(id) { return main.querySelector('#goods-' + id); }
    function node(parent, tag, style, label) {
        var element = document.createElement(tag);
        element.className = style;
        if (label !== undefined) element.textContent = label;
        parent.appendChild(element);
        return element;
    }

    // Draw the crossbar independently of the font's combining-mark support.
    function currencyMark(parent) {
        var mark = node(parent, 'span', 'goods-currency', 'M');
        node(mark, 'span', 'goods-crossbar');
    }

    function money(parent, amount) {
        var group = node(parent, 'span', 'goods-money');
        currencyMark(group);
        node(group, 'span', '', String(amount));
    }

    var list = field('list');
    var form = field('form');
    var submit = field('submit');
    var title = field('title');
    var category = field('category');
    var options = field('options');
    var file = field('file');
    var price = field('price');
    currencyMark(price.parentNode);
    var notice = field('notice');
    var imageNote = field('image-note');
    var preview = field('preview');
    var all = field('all');

    function setSubmitDisabled(disabled) {
        submit.disabled = disabled;
        if (disabled) {
            submit.classList.remove('is-hovered');
            submit.classList.add('is-disabled');
        } else {
            submit.classList.remove('is-disabled');
        }
    }

    function validPhotoName(name) {
        return typeof name === 'string' && /^[^\\/:*?"<>|\x00-\x1f]+\.png$/i.test(name) && name.indexOf('..') < 0;
    }

    function defaultPhoto(parent, key) {
        parent.innerHTML = '';
        if (!rules[key]) {
            parent.textContent = 'PNG';
            return;
        }
        var img = node(parent, 'img', '');
        img.alt = rules[key].name;
        img.src = 'resources/goods-' + key + '.png';
    }

    function photo(parent, filename, key, callback) {
        if (!validPhotoName(filename)) {
            defaultPhoto(parent, key);
            if (callback) callback(false, 'error');
            return;
        }
        // Relative to ui/ZoiPop/index.html.
        var path = '../images/' + encodeURIComponent(filename);
        var img = document.createElement('img');
        var timer;
        var done = false;
        var deadline = Date.now() + 5000;
        function finish(ok, reason) {
            if (done || img.parentNode !== parent) return;
            done = true;
            clearTimeout(timer);
            if (!ok) {
                console.warn('[ZoiPop] PNG ' + reason, img.src || path);
                defaultPhoto(parent, callback && draft ? draft.category : key);
            }
            if (callback) callback(ok, reason);
        }
        function checkImage() {
            if (done || img.parentNode !== parent) return;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) return finish(true);
            if (Date.now() >= deadline) return finish(false, 'timeout');
            timer = setTimeout(checkImage, 150);
        }
        img.alt = '';
        img.addEventListener('error', function () { finish(false, 'error'); });
        img.addEventListener('load', function () { finish(true); });
        parent.innerHTML = '';
        parent.appendChild(img);
        img.setAttribute('src', path);
        if (callback) checkImage();
    }

    function updateRows() {
        if (editing || !api.activeTeam) return;
        if (report) {
            var summary = sales.latestReport();
            report.textContent = summary ? ZoiPopText('최근 정산 (전체 팀) · ') + summary : '';
            report.style.display = summary ? '' : 'none';
        }
        var selling = false;
        rows.forEach(function (row) {
            row.sold.textContent = ZoiPopText('판매 ') + row.item.sold + ZoiPopText('개');
            var state = sales.status(row.item, api.activeTeam);
            var warning = row.item.warning || row.item.effectWarning;
            var inactive = state === ZoiPopText('판매 종료') || state === ZoiPopText('판매 중단');
            if (!inactive) selling = true;
            row.status.textContent = state + (warning ? ' · ' + warning : '');
            row.status.className = 'goods-status' + (warning || inactive ? ' inactive' : '');
        });
        if (fandomReport) {
            fandomReport.style.display = selling ? '' : 'none';
            if (selling) {
                var fandom = sales.fandomBonus(api.activeTeam);
                fandomReport.textContent = fandom ? ZoiPopText('팬덤 가산 (최근 조회) ') + '+' + fandom.total +
                    ZoiPopText('%p · 팔로워 ') + '+' + fandom.followers + ZoiPopText('%p · 최근 버블리 활동 ') +
                    '+' + fandom.activity + ZoiPopText('%p') : ZoiPopText('팬덤 가산 확인 중');
            }
        }
    }

    function renderList() {
        var team = api.activeTeam;
        list.innerHTML = '';
        rows = [];
        var items = sales.items(team);
        var full = items.length >= sales.maxItems;
        node(list, 'div', 'goods-heading', ZoiPopText('등록한 굿즈  ') + items.length + ' / ' + sales.maxItems);
        report = node(list, 'div', 'goods-card');
        report.style.display = 'none';
        fandomReport = node(list, 'div', 'goods-card goods-hint');
        fandomReport.style.display = 'none';
        if (!items.length) node(list, 'div', 'goods-card goods-empty',
            team ? ZoiPopText('아직 등록한 굿즈가 없습니다.') : ZoiPopText('아이돌 팀에 소속되어야 등록할 수 있습니다.'));
        items.forEach(function (item) {
            var card = node(list, 'div', 'goods-card goods-line');
            photo(node(card, 'div', 'goods-photo'), item.imageFile, item.category);
            var info = node(card, 'div', 'goods-flex');
            node(info, 'div', 'goods-name', item.title);
            node(info, 'div', 'goods-kind', rules[item.category].name);
            var totals = node(info, 'div', 'goods-line goods-totals');
            money(node(totals, 'span', 'goods-amount'), item.price);
            var sold = node(totals, 'span', '');
            rows.push({ item: item, sold: sold, status: node(info, 'div', 'goods-status') });
            var remove = node(card, 'button', 'goods-delete', '×');
            remove.setAttribute('aria-label', item.title + ZoiPopText(' 삭제'));
            remove.addEventListener('click', function () {
                if (busy) return;
                var pending = item.pendingSale;
                var message = pending ? ZoiPopText('’ 굿즈와 판매 기록을 삭제하고 대기 중인 지급을 포기하시겠습니까?') :
                    ZoiPopText('’ 굿즈와 판매 기록을 삭제하시겠습니까?');
                api.setConfirmation('‘' + item.title + message, function () {
                    if (api.activeTeam !== team) return;
                    if (item.pendingSale && item.pendingSale !== pending) {
                        notice.textContent = ZoiPopText('삭제 확인 중 새 지급이 대기 중입니다. 다시 확인해 주세요.');
                        return;
                    }
                    notice.textContent = sales.remove(item, pending) ? '' : ZoiPopText('정산 중입니다. 잠시 후 다시 시도해 주세요.');
                    renderList();
                });
            });
        });
        submit.textContent = full ? ZoiPopText('등록 한도 도달 (최대 ') + sales.maxItems + ZoiPopText('개)') : ZoiPopText('＋ 굿즈 등록하기');
        setSubmitDisabled(busy || !team || full);
        updateRows();
    }

    function showForm(open) {
        editing = open;
        profile.style.display = open ? 'none' : '';
        list.style.display = open ? 'none' : '';
        form.style.display = open ? '' : 'none';
        if (open) submit.textContent = ZoiPopText('등록하기');
        notice.textContent = '';
        if (!open) {
            draft = null;
            preview.innerHTML = '';
            renderList();
        }
    }

    function back() {
        if (!editing) return false;
        if (!busy) showForm(false);
        return true;
    }

    async function refresh(id) {
        if (busy) return;
        if (editing) showForm(false);
        await api.refresh(id);
        if (!editing) renderList();
        sales.tick();
    }

    function toggleOptions(open) {
        category.setAttribute('aria-expanded', String(open));
        options.style.display = open ? '' : 'none';
    }

    function selectedIds() {
        return draft.members.filter(function (member) { return member.selected; })
            .map(function (member) { return member.id; });
    }

    function validate() {
        if (!draft) return;
        var rule = rules[draft.category];
        var count = selectedIds().length;
        var length = Array.from(title.value.trim()).length;
        var input = price.value.trim();
        var amount = sales.price(draft.category, count, input);
        field('count').textContent = length + ' / 50';
        var label = rule && rule.custom ? ZoiPopText('멤버 1인당 단가') : ZoiPopText('가격');
        var priceLabel = field('price-label');
        priceLabel.textContent = label;
        if (rule && rule.custom) money(priceLabel, '1~50');
        price.setAttribute('aria-label', label);
        price.disabled = !rule || !rule.custom;
        if (price.disabled) price.value = amount ? String(amount) : '';
        var calculation = field('calculation');
        if (!rule) calculation.textContent = '';
        else if (rule.fixed) calculation.textContent = ZoiPopText('전체 멤버에게 적용됩니다.');
        else if (!count) calculation.textContent = ZoiPopText('적용 멤버를 선택하세요.');
        else if (!amount) calculation.textContent = ZoiPopText('1~50 사이의 정수를 입력하세요.');
        else {
            calculation.innerHTML = '';
            node(calculation, 'span', '', ZoiPopText('선택 멤버 ') + count + ZoiPopText('명 ×'));
            money(calculation, rule.unit || Number(input));
            node(calculation, 'span', '', '=');
            money(calculation, amount);
        }
        field('period').textContent = !rule ? '' : rule.permanent ?
            ZoiPopText('팀이 해체될 때까지 계속 판매됩니다.') : ZoiPopText('등록 후 3일 동안 판매됩니다.');
        setSubmitDisabled(busy || draft.loadingPhoto || !amount || !length || length > 50);
    }

    function updateMembers() {
        var rule = rules[draft.category];
        var locked = !!(rule && rule.all);
        draft.members.forEach(function (member) {
            if (locked) member.selected = true;
            member.button.disabled = locked;
            member.button.className = 'goods-member' + (member.selected ? ' selected' : '');
            member.button.setAttribute('aria-pressed', String(member.selected));
        });
        all.disabled = locked;
        all.textContent = locked ? ZoiPopText('전체 고정') : selectedIds().length === draft.members.length ? ZoiPopText('전체 해제') : ZoiPopText('전체 선택');
        validate();
    }

    all.addEventListener('click', function () {
        if (!draft || busy || all.disabled) return;
        var select = selectedIds().length !== draft.members.length;
        draft.members.forEach(function (member) { member.selected = select; });
        updateMembers();
    });

    category.addEventListener('click', function () { toggleOptions(options.style.display === 'none'); });
    Object.keys(rules).forEach(function (key) {
        var rule = rules[key];
        var option = node(options, 'button', 'goods-option', rule.name);
        option.addEventListener('click', function () {
            if (!draft || busy) return;
            if (key !== draft.category) price.value = '';
            draft.category = key;
            category.textContent = rule.name;
            if (!draft.imageFile && !draft.loadingPhoto) defaultPhoto(preview, key);
            toggleOptions(false);
            updateMembers();
        });
    });

    function resetPhoto() {
        if (!draft) return;
        field('file-example').style.display = file.value ? 'none' : '';
        draft.imageFile = '';
        draft.loadingPhoto = false;
        defaultPhoto(preview, draft.category);
        imageNote.textContent = file.value.trim()
            ? ZoiPopText('사진 불러오기를 누르면 내 사진이 적용됩니다. 그대로 등록하면 기본 이미지를 사용합니다.')
            : ZoiPopText('사진을 생략하면 카테고리 기본 이미지를 사용합니다. 내 사진은 ui/images에 PNG로 넣어 주세요.');
        validate();
    }

    file.addEventListener('input', resetPhoto);
    field('load').addEventListener('click', function () {
        if (!draft || busy) return;
        resetPhoto();
        var name = file.value.trim();
        if (!name) return;
        if (!validPhotoName(name)) {
            imageNote.textContent = ZoiPopText('PNG 파일명만 입력하세요. 그대로 등록하면 기본 이미지를 사용합니다.');
            return;
        }
        draft.loadingPhoto = true;
        validate();
        imageNote.textContent = ZoiPopText('사진을 불러오는 중입니다.');
        photo(preview, name, draft.category, function (ok, reason) {
            if (!draft || file.value.trim() !== name) return;
            draft.loadingPhoto = false;
            draft.imageFile = ok ? name : '';
            imageNote.textContent = ok ? ZoiPopText('사진 1장 선택됨') :
                (reason === 'timeout' ? ZoiPopText('사진 로드 응답이 없습니다. ') : ZoiPopText('PNG를 열 수 없습니다. ')) +
                'ui/images/' + name + ZoiPopText(' 대신 기본 이미지를 사용합니다.');
            validate();
        });
    });

    function start() {
        var team = api.activeTeam;
        if (!team) return;
        draft = { team: team, category: '', members: [] };
        showForm(true);
        title.value = file.value = price.value = '';
        category.textContent = ZoiPopText('선택 (최대 1개)');
        toggleOptions(false);
        resetPhoto();
        var current = draft;
        var members = field('members');
        members.innerHTML = '';
        team.ids.forEach(function (id) {
            var button = node(members, 'button', 'goods-member', ZoiPopText('조이 ') + id);
            var member = { id: id, button: button, selected: true };
            current.members.push(member);
            button.addEventListener('click', function () {
                if (draft !== current || busy || button.disabled) return;
                member.selected = !member.selected;
                updateMembers();
            });
            api.cli('entity.get_character_info', { entity_id: id }).then(function (info) {
                if (draft !== current || !info || !info.name) return;
                button.textContent = info.name;
            }).catch(function () { /* Keep the member ID. */ });
        });
        updateMembers();
        form.scrollTop = 0;
    }

    title.addEventListener('input', validate);
    price.addEventListener('input', validate);
    submit.addEventListener('click', async function () {
        if (busy || submit.disabled) return;
        if (!editing) return start();
        validate();
        if (submit.disabled) return;
        busy = true;
        setSubmitDisabled(true);
        form.setAttribute('inert', '');
        try {
            await sales.register(draft.team, {
                title: title.value.trim(), category: draft.category, ids: selectedIds(),
                imageFile: draft.imageFile, input: price.value.trim()
            });
            busy = false;
            showForm(false);
            list.scrollTop = 0;
            if (!inzoi.saveState) notice.textContent = ZoiPopText('이 환경에서는 게임 저장 연동을 지원하지 않습니다.');
        } catch (error) {
            notice.textContent = api.errorText(error);
        } finally {
            busy = false;
            form.removeAttribute('inert');
            validate();
            onIdle();
        }
    });

    window._onStateLoaded = function () {
        sales.reset();
        showForm(false);
        sales.tick();
    };
    api.onTeamDisbanded = sales.disband;
    return { refresh: refresh, back: back, get busy() { return busy; } };
};
