/**
 * SOS联系人（循环拨打 / 联系人列表）
 */
(function () {
  'use strict';

  var TITLE = 'SOS联系人';
  var MAX_CONTACTS = 3;

  var TIMES_OPTIONS = [
    { value: 1, label: '1次' },
    { value: 2, label: '2次' },
    { value: 3, label: '3次' }
  ];

  /** 联系人类型快捷选项 */
  var TYPE_OPTIONS = ['老伴', '儿子', '女儿', '女婿', '儿媳', '孙子', '孙女'];

  /**
   * SOS联系人相关物模型参数
   * TODO: 当前物模型（JavaScript/device-model.js）未定义相关字段，接口补齐后替换为真实参数名
   */
  var PARAMS = {
    loop: 'sosLoopSwitch',
    times: 'sosLoopTimes',
    contacts: 'sosContactList'
  };

  /** 页面状态；TODO: 接入设备数据后改为查询结果 */
  var state = {
    loopEnabled: false,
    times: 2,
    contacts: []
  };

  var uid = 0;

  /** 弹层状态：{ kind: 'type' | 'times', contactId: String, pending: * } */
  var sheetState = { kind: '', contactId: '', pending: null };

  var toastTimer = null;

  /* ---------------- 工具 ---------------- */
  function toast(message) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-show');
    }, 1600);
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function createContact() {
    uid += 1;
    return { id: 'c' + uid, name: '', phone: '', type: '' };
  }

  function findContact(id) {
    for (var i = 0; i < state.contacts.length; i++) {
      if (state.contacts[i].id === id) return state.contacts[i];
    }
    return null;
  }

  /* ---------------- 展示 ---------------- */
  var DELETE_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"' +
    ' stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M4 7h16" /><path d="M9 7V5h6v2" />' +
    '<path d="M6.5 7l1 13h9l1-13" /><path d="M10.5 10.5v6M13.5 10.5v6" /></svg>';

  var SORT_SVG =
    '<img class="drag-icon" src="../image/icon_drag.png" alt="" />';

  function renderContact(contact, index) {
    return (
      '<section class="contact-card" data-id="' + contact.id + '">' +
      '<div class="contact-head">' +
      '<h2 class="contact-title">联系人' + (index + 1) + '</h2>' +
      '<div class="contact-actions">' +
      '<button type="button" class="icon-action" data-act="remove" aria-label="删除联系人">' +
      DELETE_SVG +
      '</button>' +
      '<button type="button" class="icon-action icon-action--drag" data-act="drag"' +
      ' aria-label="拖动调整联系人顺序">' +
      SORT_SVG +
      '</button>' +
      '</div>' +
      '</div>' +

      '<div class="field">' +
      '<label class="field-label"><span class="field-required">*</span>姓名</label>' +
      '<div class="field-box">' +
      '<input class="field-input" data-field="name" type="text" maxlength="12"' +
      ' placeholder="请输入联系人姓名" value="' + escapeHtml(contact.name) + '" />' +
      '</div>' +
      '</div>' +

      '<div class="field">' +
      '<label class="field-label"><span class="field-required">*</span>电话</label>' +
      '<div class="field-box">' +
      '<input class="field-input" data-field="phone" type="tel" inputmode="numeric"' +
      ' maxlength="11" placeholder="请输入联系人电话" value="' + escapeHtml(contact.phone) + '" />' +
      '</div>' +
      '</div>' +

      '<div class="field">' +
      '<label class="field-label">类型</label>' +
      '<div class="field-box">' +
      '<input class="field-input" data-field="type" type="text" maxlength="10"' +
      ' placeholder="请选择联系人类型" value="' + escapeHtml(contact.type) + '" />' +
      '<button type="button" class="field-pick" data-act="pickType">请选择联系人类型</button>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderContacts() {
    var list = document.getElementById('contactList');
    list.innerHTML = state.contacts.map(renderContact).join('');
  }

  function render() {
    var switchEl = document.getElementById('loopSwitch');
    switchEl.classList.toggle('is-on', state.loopEnabled);
    switchEl.setAttribute('aria-checked', String(state.loopEnabled));

    var timesLabel = '2次';
    TIMES_OPTIONS.forEach(function (item) {
      if (item.value === state.times) timesLabel = item.label;
    });
    document.getElementById('timesValue').textContent = timesLabel;

    document.getElementById('timesCard').classList.toggle('is-hidden', !state.loopEnabled);
    document.getElementById('footer').classList.toggle('is-hidden', !state.loopEnabled);

    var canAdd = state.loopEnabled && state.contacts.length < MAX_CONTACTS;
    document.getElementById('btnAdd').classList.toggle('is-hidden', !canAdd);
  }

  /* ---------------- 联系人操作 ---------------- */
  function addContact() {
    if (state.contacts.length >= MAX_CONTACTS) {
      toast('最多设置' + MAX_CONTACTS + '人');
      return;
    }
    state.contacts.push(createContact());
    renderContacts();
    render();
  }

  function removeContact(id) {
    state.contacts = state.contacts.filter(function (item) {
      return item.id !== id;
    });
    renderContacts();
    render();
  }

  /* ---------------- 拖动排序 ---------------- */
  var dragState = null;

  function beginDrag(handle, event) {
    var card = handle.closest('.contact-card');
    if (!card) return;

    dragState = {
      card: card,
      id: card.getAttribute('data-id'),
      startY: event.clientY,
      pointerId: event.pointerId
    };

    card.classList.add('is-dragging');

    // 捕获指针，保证手指移出图标后仍持续收到 move / up 事件
    if (handle.setPointerCapture) {
      try {
        handle.setPointerCapture(event.pointerId);
      } catch (e) {
        // 部分环境不支持指针捕获，退化为普通事件流
      }
    }
  }

  function updateDrag(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    dragState.card.style.transform =
      'translateY(' + (event.clientY - dragState.startY) + 'px)';
  }

  function resetDrag() {
    if (!dragState) return;
    dragState.card.classList.remove('is-dragging');
    dragState.card.style.transform = '';
    dragState = null;
  }

  function endDrag(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    var card = dragState.card;
    var id = dragState.id;
    var list = document.getElementById('contactList');

    // 除被拖动卡片外的其余卡片，用于计算插入位置
    var others = Array.prototype.filter.call(
      list.querySelectorAll('.contact-card'),
      function (item) {
        return item !== card;
      }
    );

    // 被拖动卡片移动后的顶部位置（含 transform 位移）
    var draggedTop = card.getBoundingClientRect().top;

    // 只比较顶部位置：拖动卡片顶部高于某张卡片顶部时，就插到它前面
    var insertAt = others.length;
    for (var i = 0; i < others.length; i++) {
      if (draggedTop < others[i].getBoundingClientRect().top) {
        insertAt = i;
        break;
      }
    }

    var order = others.map(function (item) {
      return item.getAttribute('data-id');
    });
    order.splice(insertAt, 0, id);

    var sorted = order
      .map(findContact)
      .filter(function (item) {
        return !!item;
      });

    var changed = sorted.some(function (item, index) {
      return state.contacts[index] !== item;
    });

    resetDrag();

    if (changed) {
      state.contacts = sorted;
      renderContacts();
    }
  }

  function cancelDrag() {
    resetDrag();
  }

  /* ---------------- 弹层 ---------------- */
  function openSheet(kind, contactId) {
    sheetState.kind = kind;
    sheetState.contactId = contactId || '';

    var title = kind === 'type' ? '请选择联系人类型' : '请选择循环拨打次数';
    var options = kind === 'type' ? TYPE_OPTIONS : TIMES_OPTIONS;

    document.getElementById('sheetTitle').textContent = title;

    if (kind === 'type') {
      var contact = findContact(sheetState.contactId);
      sheetState.pending = contact ? contact.type : '';
    } else {
      sheetState.pending = state.times;
    }

    document.getElementById('sheetList').innerHTML = options
      .map(function (item) {
        var option = typeof item === 'string' ? { value: item, label: item } : item;
        return (
          '<li class="sheet-item" role="radio" data-value="' + escapeHtml(option.value) + '">' +
          escapeHtml(option.label) +
          '</li>'
        );
      })
      .join('');

    syncSheetSelection();
    document.getElementById('sheetMask').classList.remove('is-hidden');
  }

  function syncSheetSelection() {
    var items = document.querySelectorAll('#sheetList .sheet-item');
    Array.prototype.forEach.call(items, function (item) {
      var active = item.getAttribute('data-value') === String(sheetState.pending);
      item.classList.toggle('is-pending', active);
      item.setAttribute('aria-checked', String(active));
    });
  }

  function closeSheet() {
    document.getElementById('sheetMask').classList.add('is-hidden');
    sheetState.kind = '';
    sheetState.contactId = '';
    sheetState.pending = null;
  }

  function confirmSheet() {
    if (sheetState.pending == null || sheetState.pending === '') {
      closeSheet();
      return;
    }

    if (sheetState.kind === 'type') {
      var contact = findContact(sheetState.contactId);
      if (contact) {
        contact.type = String(sheetState.pending);
        renderContacts();
      }
    } else if (sheetState.kind === 'times') {
      state.times = Number(sheetState.pending);
      render();
    }

    closeSheet();
  }

  /* ---------------- 保存 ---------------- */
  function validate() {
    if (!state.loopEnabled) return '';

    var contacts = state.contacts.filter(function (item) {
      return item.name || item.phone;
    });

    if (!contacts.length) return '请至少添加一位SOS联系人';

    for (var i = 0; i < contacts.length; i++) {
      var item = contacts[i];
      if (!item.name) return '请填写联系人' + (i + 1) + '的姓名';
      if (!item.phone) return '请填写联系人' + (i + 1) + '的电话';
      if (!/^1\d{10}$/.test(item.phone)) return '联系人' + (i + 1) + '的电话格式不正确';
    }

    return '';
  }

  /**
   * 保存SOS联系人设置
   * 物模型字段就绪前只在本地生效，避免下发无效参数
   */
  function saveSettings() {
    var error = validate();
    if (error) {
      toast(error);
      return;
    }

    var model = window.DEVICE_MODEL || {};
    var missing = Object.keys(PARAMS).filter(function (key) {
      return !model[PARAMS[key]];
    });

    if (missing.length) {
      console.warn('[sosContact] 物模型暂未定义SOS联系人参数，仅本地生效：', missing.join('、'));
      toast('保存成功');
      return Promise.resolve(null);
    }

    var contacts = state.contacts
      .filter(function (item) {
        return item.name && item.phone;
      })
      .map(function (item, i) {
        return { index: i + 1, name: item.name, phone: item.phone, type: item.type || '' };
      });

    var controlParam = {
      parameters: {
        param: [
          { name: PARAMS.loop, content: state.loopEnabled ? '1' : '0', index: '0' },
          { name: PARAMS.times, content: String(state.times), index: '1' },
          { name: PARAMS.contacts, content: JSON.stringify(contacts), index: '2' }
        ]
      }
    };

    return window.appBridge
      .fetchDeviceControlParam(controlParam)
      .then(function (result) {
        if (String(result && result.resultCode) !== '0') {
          toast((result && result.resultCodeDesc) || '保存失败');
          return result;
        }
        toast('保存成功');
        return result;
      })
      .catch(function (error) {
        console.error('[sosContact] fetchDeviceControlParam 调用失败：', error);
        toast('保存失败');
      });
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindContacts() {
    var list = document.getElementById('contactList');

    // 输入：只更新状态，避免重渲染打断输入
    list.addEventListener('input', function (event) {
      var input = event.target;
      var field = input.getAttribute && input.getAttribute('data-field');
      if (!field) return;

      var card = input.closest('.contact-card');
      var contact = card && findContact(card.getAttribute('data-id'));
      if (!contact) return;

      if (field === 'phone') {
        var digits = input.value.replace(/\D/g, '').slice(0, 11);
        if (digits !== input.value) input.value = digits;
        contact.phone = digits;
      } else {
        contact[field] = input.value;
      }
    });

    list.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== list) {
        var action = target.getAttribute && target.getAttribute('data-act');
        if (action) {
          var card = target.closest('.contact-card');
          var id = card && card.getAttribute('data-id');
          if (!id) return;

          if (action === 'remove') removeContact(id);
          if (action === 'pickType') openSheet('type', id);
          return;
        }
        target = target.parentNode;
      }
    });

    // 拖动排序：按住拖动图标后上下移动即可调整顺序
    list.addEventListener('pointerdown', function (event) {
      var handle = event.target.closest && event.target.closest('[data-act="drag"]');
      if (!handle) return;
      event.preventDefault();
      beginDrag(handle, event);
    });
    list.addEventListener('pointermove', updateDrag);
    list.addEventListener('pointerup', endDrag);
    list.addEventListener('pointercancel', cancelDrag);
  }

  function bindSwitch() {
    document.getElementById('loopSwitch').addEventListener('click', function () {
      state.loopEnabled = !state.loopEnabled;

      // 开启且没有联系人时，默认带出一位待填写联系人
      if (state.loopEnabled && !state.contacts.length) {
        state.contacts.push(createContact());
        renderContacts();
      }

      render();
    });
  }

  function bindSheet() {
    document.getElementById('rowTimes').addEventListener('click', function () {
      openSheet('times');
    });

    document.getElementById('sheetList').addEventListener('click', function (event) {
      var item = event.target.closest('.sheet-item');
      if (!item) return;
      sheetState.pending = item.getAttribute('data-value');
      syncSheetSelection();
    });

    document.getElementById('sheetClose').addEventListener('click', closeSheet);
    document.getElementById('sheetConfirm').addEventListener('click', confirmSheet);
    document.getElementById('sheetMask').addEventListener('click', function (event) {
      if (event.target === this) closeSheet();
    });
  }

  /* ---------------- 顶部导航 ---------------- */
  /** 页面级返回处理，返回 true 表示继续返回上一页 */
  function handleBack() {
    // TODO: 如存在未保存内容 / 二次确认弹窗，在此拦截并 return false
    return true;
  }

  function bindHeader() {
    document.getElementById('btnBack').addEventListener('click', function () {
      if (handleBack()) {
        window.appBridge.back('../index.html');
      }
    });
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    window.appBridge.setTitle(TITLE).catch(function () {});

    window.appBridge
      .interceptBack(function () {
        if (handleBack()) {
          window.appBridge.back('../index.html');
        }
      })
      .catch(function () {});

    bindHeader();
    bindSwitch();
    bindContacts();
    bindSheet();
    document.getElementById('btnAdd').addEventListener('click', addContact);
    document.getElementById('btnSave').addEventListener('click', saveSettings);

    renderContacts();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
