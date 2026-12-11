/**
 * 设备白名单（SOS联系人以外的呼入号码）
 */
(function () {
  'use strict';

  var TITLE = '设备白名单';

  /** 联系人类型快捷选项 */
  var TYPE_OPTIONS = ['老伴', '儿子', '女儿', '女婿', '儿媳', '孙子', '孙女'];

  /**
   * 设备白名单物模型参数
   * TODO: 当前物模型（JavaScript/device-model.js）未定义该字段，接口补齐后替换为真实参数名
   */
  var PARAM_NAME = 'whiteListContacts';

  /** 页面状态；TODO: 接入设备数据后改为查询结果 */
  var state = {
    contacts: []
  };

  var uid = 0;

  /** 类型弹层状态：{ contactId: String, pending: String } */
  var sheetState = { contactId: '', pending: '' };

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
    return { id: 'w' + uid, name: '', phone: '', type: '' };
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

  function renderContact(contact, index) {
    return (
      '<section class="contact-card" data-id="' + contact.id + '">' +
      '<div class="contact-head">' +
      '<h2 class="contact-title">白名单' + (index + 1) + '</h2>' +
      '<button type="button" class="icon-action" data-act="remove" aria-label="删除白名单">' +
      DELETE_SVG +
      '</button>' +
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
    document.getElementById('contactList').innerHTML = state.contacts.map(renderContact).join('');
  }

  function render() {
    var isEmpty = !state.contacts.length;

    document.getElementById('notice').classList.toggle('is-hidden', isEmpty);
    document.getElementById('emptyState').classList.toggle('is-hidden', !isEmpty);
    document.getElementById('btnSave').disabled = isEmpty;
  }

  /* ---------------- 联系人操作 ---------------- */
  function addContact() {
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

  /* ---------------- 类型弹层 ---------------- */
  function openTypeSheet(contactId) {
    var contact = findContact(contactId);
    if (!contact) return;

    sheetState.contactId = contactId;
    sheetState.pending = contact.type;

    document.getElementById('sheetList').innerHTML = TYPE_OPTIONS.map(function (option) {
      return (
        '<li class="sheet-item" role="radio" data-value="' + escapeHtml(option) + '">' +
        escapeHtml(option) +
        '</li>'
      );
    }).join('');

    syncSheetSelection();
    document.getElementById('sheetMask').classList.remove('is-hidden');
  }

  function syncSheetSelection() {
    var items = document.querySelectorAll('#sheetList .sheet-item');
    Array.prototype.forEach.call(items, function (item) {
      var active = item.getAttribute('data-value') === sheetState.pending;
      item.classList.toggle('is-pending', active);
      item.setAttribute('aria-checked', String(active));
    });
  }

  function closeTypeSheet() {
    document.getElementById('sheetMask').classList.add('is-hidden');
    sheetState.contactId = '';
    sheetState.pending = '';
  }

  function confirmTypeSheet() {
    var contact = findContact(sheetState.contactId);
    if (contact && sheetState.pending) {
      contact.type = sheetState.pending;
      renderContacts();
    }
    closeTypeSheet();
  }

  /* ---------------- 保存 ---------------- */
  function validate() {
    if (!state.contacts.length) return '请先添加白名单';

    for (var i = 0; i < state.contacts.length; i++) {
      var item = state.contacts[i];
      if (!item.name) return '请填写白名单' + (i + 1) + '的姓名';
      if (!item.phone) return '请填写白名单' + (i + 1) + '的电话';
      if (!/^1\d{10}$/.test(item.phone)) return '白名单' + (i + 1) + '的电话格式不正确';
    }

    return '';
  }

  /**
   * 保存设备白名单
   * 物模型字段就绪前只在本地生效，避免下发无效参数
   */
  function saveSettings() {
    var error = validate();
    if (error) {
      toast(error);
      return;
    }

    var model = window.DEVICE_MODEL || {};

    if (!model[PARAM_NAME]) {
      console.warn('[whiteList] 物模型暂未定义设备白名单参数，仅本地生效：', PARAM_NAME);
      toast('保存成功');
      return Promise.resolve(null);
    }

    var contacts = state.contacts.map(function (item, i) {
      return { index: i + 1, name: item.name, phone: item.phone, type: item.type || '' };
    });

    var controlParam = {
      parameters: {
        param: [{ name: PARAM_NAME, content: JSON.stringify(contacts), index: '0' }]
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
        console.error('[whiteList] fetchDeviceControlParam 调用失败：', error);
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
          if (action === 'pickType') openTypeSheet(id);
          return;
        }
        target = target.parentNode;
      }
    });
  }

  function bindSheet() {
    document.getElementById('sheetList').addEventListener('click', function (event) {
      var item = event.target.closest('.sheet-item');
      if (!item) return;
      sheetState.pending = item.getAttribute('data-value');
      syncSheetSelection();
    });

    document.getElementById('sheetClose').addEventListener('click', closeTypeSheet);
    document.getElementById('sheetConfirm').addEventListener('click', confirmTypeSheet);
    document.getElementById('sheetMask').addEventListener('click', function (event) {
      if (event.target === this) closeTypeSheet();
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
    bindContacts();
    bindSheet();
    document.getElementById('btnAdd').addEventListener('click', addContact);
    document.getElementById('btnSave').addEventListener('click', saveSettings);

    renderContacts();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
