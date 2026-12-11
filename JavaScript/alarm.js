/**
 * 闹钟提醒页交互逻辑
 */
(function () {
  'use strict';

  var PAGE_TITLE = '闹钟提醒';
  var ITEM_HEIGHT = 51;
  var SWIPE_WIDTH = 76;

  var DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  var DAY_LABELS = {
    mon: '周一',
    tue: '周二',
    wed: '周三',
    thu: '周四',
    fri: '周五',
    sat: '周六',
    sun: '周日'
  };

  var REPEAT_OPTIONS = [{ key: 'never', label: '从不' }].concat(
    DAY_KEYS.map(function (key) {
      return { key: key, label: DAY_LABELS[key] };
    })
  );

  var COUNT_OPTIONS = [1, 2, 3];

  /* ---------------- 数据层（预留接口，当前仅内存，不落盘） ---------------- */
  var reminders = [
    { id: 'r1', hour: 12, minute: 0, content: '该吃降压药了', repeat: DAY_KEYS.slice(), count: 3 },
    { id: 'r2', hour: 9, minute: 0, content: '该吃早餐了', repeat: ['never'], count: 3 }
  ];

  /**
   * 闹钟数据读写骨架
   * TODO: 接入云网关 / 云端闹钟接口后，仅需替换本对象内各方法的实现，
   *       页面渲染与交互逻辑无需调整（返回 Promise 即可）。
   */
  var dataSource = {
    /** 拉取闹钟列表 */
    load: function () {
      return Promise.resolve(reminders.slice());
    },

    /** 新增闹钟 */
    create: function (item) {
      reminders.push({
        id: 'r' + Date.now(),
        hour: item.hour,
        minute: item.minute,
        content: item.content,
        repeat: item.repeat.slice(),
        count: item.count
      });
      return Promise.resolve();
    },

    /** 更新闹钟 */
    update: function (item) {
      for (var i = 0; i < reminders.length; i++) {
        if (reminders[i].id !== item.id) continue;
        reminders[i].hour = item.hour;
        reminders[i].minute = item.minute;
        reminders[i].content = item.content;
        reminders[i].repeat = item.repeat.slice();
        reminders[i].count = item.count;
        break;
      }
      return Promise.resolve();
    },

    /** 删除闹钟 */
    remove: function (id) {
      reminders = reminders.filter(function (item) {
        return item.id !== id;
      });
      return Promise.resolve();
    }
  };

  /* ---------------- DOM ---------------- */
  var listView = document.getElementById('listView');
  var editorView = document.getElementById('editorView');
  var emptyState = document.getElementById('emptyState');
  var alarmList = document.getElementById('alarmList');
  var footerList = document.getElementById('footerList');
  var footerEditor = document.getElementById('footerEditor');

  var hourWheel = document.getElementById('hourWheel');
  var minuteWheel = document.getElementById('minuteWheel');
  var contentInput = document.getElementById('contentInput');
  var repeatValue = document.getElementById('repeatValue');
  var countValue = document.getElementById('countValue');

  var btnAdd = document.getElementById('btnAdd');
  var btnSave = document.getElementById('btnSave');
  var btnDelete = document.getElementById('btnDelete');

  var sheetMask = document.getElementById('sheetMask');
  var repeatSheet = document.getElementById('repeatSheet');
  var countSheet = document.getElementById('countSheet');
  var repeatOptions = document.getElementById('repeatOptions');
  var countOptions = document.getElementById('countOptions');

  /* ---------------- 页面状态 ---------------- */
  var editingId = null;
  var draft = { repeat: ['never'], count: 3 };
  var sheetRepeat = [];
  var sheetCount = 3;
  var activeSheet = null;
  var toastTimer = null;

  /* ---------------- 工具 ---------------- */
  function pad(value) {
    return String(value).length < 2 ? '0' + value : String(value);
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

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

  /** 重复规则摘要：从不 / 每天 / 周一、周三 */
  function repeatSummary(repeat) {
    var list = repeat || [];
    if (!list.length || list.indexOf('never') >= 0) return '从不';

    var days = DAY_KEYS.filter(function (key) {
      return list.indexOf(key) >= 0;
    });

    if (!days.length) return '从不';
    if (days.length === DAY_KEYS.length) return '每天';

    return days
      .map(function (key) {
        return DAY_LABELS[key];
      })
      .join('、');
  }

  /* ---------------- 视图切换 ---------------- */
  function setView(name) {
    var isEditor = name === 'editor';

    listView.classList.toggle('is-hidden', isEditor);
    editorView.classList.toggle('is-hidden', !isEditor);
    footerList.classList.toggle('is-hidden', isEditor);
    footerEditor.classList.toggle('is-hidden', !isEditor);
    window.scrollTo(0, 0);
  }

  /* ---------------- 列表渲染 ---------------- */
  function renderList() {
    alarmList.innerHTML = reminders
      .map(function (item) {
        var summary = repeatSummary(item.repeat);

        return (
          '<li class="alarm-item" data-id="' + item.id + '">' +
          '<button type="button" class="alarm-delete" data-delete="' + item.id + '">删除</button>' +
          '<div class="alarm-card">' +
          '<span class="alarm-bar"></span>' +
          '<span class="alarm-time">' + pad(item.hour) + ':' + pad(item.minute) + '</span>' +
          '<img class="alarm-icon" src="../image/icon_clock.png" alt="" />' +
          '<div class="alarm-info">' +
          '<p class="alarm-title">' + escapeHtml(item.content) + '</p>' +
          '<p class="alarm-sub">语音播报 | ' +
          (summary === '从不' ? '仅一次' : summary) +
          '</p>' +
          '</div>' +
          '<button type="button" class="alarm-edit" data-edit="' + item.id + '" aria-label="编辑">' +
          '<img src="../image/icon_edit.png" alt="" />' +
          '</button>' +
          '</div>' +
          '</li>'
        );
      })
      .join('');

    emptyState.classList.toggle('is-hidden', reminders.length > 0);
    bindSwipe();
  }

  /* ---------------- 左滑删除 ---------------- */
  function setCardOffset(item, offset) {
    var card = item.querySelector('.alarm-card');
    item.dataset.offset = String(offset);
    item.classList.toggle('is-swiped', offset < 0);
    card.style.transform = offset ? 'translateX(' + offset + 'px)' : '';
  }

  function closeOtherCards(except) {
    Array.prototype.forEach.call(alarmList.children, function (item) {
      if (item === except) return;
      if (Number(item.dataset.offset || 0) < 0) setCardOffset(item, 0);
    });
  }

  function bindSwipe() {
    Array.prototype.forEach.call(alarmList.children, function (item) {
      var card = item.querySelector('.alarm-card');
      var startX = 0;
      var startY = 0;
      var base = 0;
      var dragging = false;
      var decided = false;
      var moved = false;

      card.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;

        closeOtherCards(item);
        startX = event.clientX;
        startY = event.clientY;
        base = Number(item.dataset.offset || 0);
        dragging = true;
        decided = false;
        moved = false;
      });

      card.addEventListener('pointermove', function (event) {
        if (!dragging) return;

        var dx = event.clientX - startX;
        var dy = event.clientY - startY;

        if (!decided) {
          if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
          if (Math.abs(dy) > Math.abs(dx)) {
            // 判定为纵向滚动，放弃本次滑动
            dragging = false;
            card.classList.remove('is-dragging');
            return;
          }
          decided = true;
          card.classList.add('is-dragging');
        }

        moved = true;
        var offset = Math.max(-SWIPE_WIDTH, Math.min(0, base + dx));
        card.style.transform = offset ? 'translateX(' + offset + 'px)' : '';
        item.dataset.offset = String(offset);
        item.classList.toggle('is-swiped', offset < 0);
      });

      function endDrag() {
        if (!dragging) return;
        dragging = false;
        card.classList.remove('is-dragging');

        if (!decided) return;

        var offset = Number(item.dataset.offset || 0);
        setCardOffset(item, offset < -SWIPE_WIDTH / 2 ? -SWIPE_WIDTH : 0);

        if (moved) {
          // 拖动结束后抑制一次点击，避免误触编辑
          card.dataset.suppressClick = '1';
          setTimeout(function () {
            delete card.dataset.suppressClick;
          }, 0);
        }
      }

      card.addEventListener('pointerup', endDrag);
      card.addEventListener('pointercancel', endDrag);

      card.addEventListener(
        'click',
        function (event) {
          if (card.dataset.suppressClick) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          if (Number(item.dataset.offset || 0) < 0) {
            // 已滑开时点击仅收起
            event.preventDefault();
            event.stopPropagation();
            setCardOffset(item, 0);
          }
        },
        true
      );
    });
  }

  /* ---------------- 时间轮盘 ---------------- */
  function buildWheel(colEl, total) {
    var html = '';
    for (var i = 0; i < total; i++) {
      html += '<div class="wheel-item" data-value="' + i + '">' + pad(i) + '</div>';
    }
    colEl.innerHTML = html;
    updateWheelSelection(colEl);
  }

  function updateWheelSelection(colEl) {
    var index = Math.round(colEl.scrollTop / ITEM_HEIGHT);
    index = Math.max(0, Math.min(colEl.children.length - 1, index));

    Array.prototype.forEach.call(colEl.children, function (el, i) {
      el.classList.toggle('is-selected', i === index);
    });
  }

  function bindWheel(colEl) {
    colEl.addEventListener(
      'scroll',
      function () {
        updateWheelSelection(colEl);
      },
      { passive: true }
    );
  }

  function setWheelValue(colEl, value) {
    colEl.scrollTop = value * ITEM_HEIGHT;
    updateWheelSelection(colEl);
  }

  function readWheelValue(colEl) {
    var index = Math.round(colEl.scrollTop / ITEM_HEIGHT);
    return Math.max(0, Math.min(colEl.children.length - 1, index));
  }

  /* ---------------- 编辑视图 ---------------- */
  function updateRepeatValue() {
    repeatValue.textContent = repeatSummary(draft.repeat);
  }

  function updateCountValue() {
    countValue.textContent = draft.count + '次';
  }

  function openEditor(id) {
    editingId = id || null;

    var current = null;
    if (editingId) {
      current = reminders.filter(function (item) {
        return item.id === editingId;
      })[0];
    }

    var now = new Date();
    var hour = current ? current.hour : now.getHours();
    var minute = current ? current.minute : now.getMinutes();

    draft.repeat = current ? current.repeat.slice() : ['never'];
    draft.count = current ? current.count : 3;

    contentInput.value = current ? current.content : '';
    btnSave.disabled = !contentInput.value.trim();
    btnDelete.classList.toggle('is-hidden', !current);

    updateRepeatValue();
    updateCountValue();
    setView('editor');

    // 视图可见后再定位轮盘，避免 display:none 时 scrollTop 赋值失效
    requestAnimationFrame(function () {
      setWheelValue(hourWheel, hour);
      setWheelValue(minuteWheel, minute);
    });
  }

  function saveReminder() {
    var content = contentInput.value.trim();
    if (!content) {
      toast('请输入提醒内容');
      return;
    }

    var payload = {
      id: editingId,
      hour: readWheelValue(hourWheel),
      minute: readWheelValue(minuteWheel),
      content: content,
      repeat: draft.repeat.slice(),
      count: draft.count
    };

    var action = editingId ? dataSource.update(payload) : dataSource.create(payload);

    action
      .then(function () {
        return dataSource.load();
      })
      .then(function (list) {
        reminders = list;
        renderList();
        setView('list');
        toast('保存成功');
      })
      .catch(function (error) {
        console.error('[alarm] 保存闹钟失败：', error);
        toast('保存失败');
      });
  }

  function deleteReminder(id) {
    dataSource
      .remove(id)
      .then(function () {
        return dataSource.load();
      })
      .then(function (list) {
        reminders = list;
        renderList();
        toast('已删除');
      })
      .catch(function (error) {
        console.error('[alarm] 删除闹钟失败：', error);
        toast('删除失败');
      });
  }

  /* ---------------- 弹层 ---------------- */
  function renderRepeatOptions() {
    repeatOptions.innerHTML = REPEAT_OPTIONS.map(function (option) {
      var selected = sheetRepeat.indexOf(option.key) >= 0;

      return (
        '<li>' +
        '<button type="button" class="sheet-option' + (selected ? ' is-selected' : '') +
        '" data-key="' + option.key + '">' + option.label + '</button>' +
        '</li>'
      );
    }).join('');
  }

  function renderCountOptions() {
    countOptions.innerHTML = COUNT_OPTIONS.map(function (num) {
      var selected = sheetCount === num;

      return (
        '<li>' +
        '<button type="button" class="sheet-option' + (selected ? ' is-selected' : '') +
        '" data-count="' + num + '">' + num + '次</button>' +
        '</li>'
      );
    }).join('');
  }

  function openSheet(sheetEl) {
    activeSheet = sheetEl;
    sheetEl.classList.add('is-open');
    sheetMask.classList.add('is-open');
    document.body.classList.add('is-sheet-open');
  }

  function closeSheet() {
    if (!activeSheet) return;

    activeSheet.classList.remove('is-open');
    activeSheet = null;
    sheetMask.classList.remove('is-open');
    document.body.classList.remove('is-sheet-open');
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindEvents() {
    btnAdd.addEventListener('click', function () {
      openEditor(null);
    });

    btnSave.addEventListener('click', saveReminder);

    btnDelete.addEventListener('click', function () {
      if (!editingId) return;
      var id = editingId;
      setView('list');
      deleteReminder(id);
    });

    contentInput.addEventListener('input', function () {
      btnSave.disabled = !contentInput.value.trim();
    });

    // 列表内编辑 / 删除（事件委托）
    alarmList.addEventListener('click', function (event) {
      var editBtn = event.target.closest('[data-edit]');
      if (editBtn) {
        openEditor(editBtn.getAttribute('data-edit'));
        return;
      }

      var deleteBtn = event.target.closest('[data-delete]');
      if (deleteBtn) {
        deleteReminder(deleteBtn.getAttribute('data-delete'));
      }
    });

    document.getElementById('repeatRow').addEventListener('click', function () {
      sheetRepeat = draft.repeat.slice();
      renderRepeatOptions();
      openSheet(repeatSheet);
    });

    document.getElementById('countRow').addEventListener('click', function () {
      sheetCount = draft.count;
      renderCountOptions();
      openSheet(countSheet);
    });

    repeatOptions.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-key]');
      if (!btn) return;

      var key = btn.getAttribute('data-key');

      if (key === 'never') {
        var isNeverSelected = sheetRepeat.length === 1 && sheetRepeat[0] === 'never';
        sheetRepeat = isNeverSelected ? [] : ['never'];
      } else {
        var days = sheetRepeat.filter(function (item) {
          return item !== 'never';
        });
        var index = days.indexOf(key);

        if (index >= 0) days.splice(index, 1);
        else days.push(key);

        sheetRepeat = days;
      }

      renderRepeatOptions();
    });

    countOptions.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-count]');
      if (!btn) return;

      sheetCount = Number(btn.getAttribute('data-count'));
      renderCountOptions();
    });

    document.getElementById('repeatConfirm').addEventListener('click', function () {
      draft.repeat = sheetRepeat.slice();
      updateRepeatValue();
      closeSheet();
    });

    document.getElementById('countConfirm').addEventListener('click', function () {
      draft.count = sheetCount;
      updateCountValue();
      closeSheet();
    });

    sheetMask.addEventListener('click', closeSheet);

    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (btn) {
      btn.addEventListener('click', closeSheet);
    });
  }

  /* ---------------- 顶部导航 ---------------- */
  /** 页面级返回处理，返回 true 表示继续返回上一页 */
  function handleBack() {
    if (activeSheet) {
      closeSheet();
      return false;
    }

    if (!editorView.classList.contains('is-hidden')) {
      setView('list');
      return false;
    }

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
    window.appBridge.setTitle(PAGE_TITLE).catch(function () {});

    window.appBridge
      .interceptBack(function () {
        if (handleBack()) {
          window.appBridge.back('../index.html');
        }
      })
      .catch(function () {});

    buildWheel(hourWheel, 24);
    buildWheel(minuteWheel, 60);
    bindWheel(hourWheel);
    bindWheel(minuteWheel);

    bindHeader();
    bindEvents();

    renderList();
    setView('list');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
