/**
 * 历史记录（通话记录 / 告警记录）
 */
(function () {
  'use strict';

  var PAGE_TITLE = '历史记录';

  /** 告警类型图标（PNG 自带浅粉圆底） */
  var ALARM_ICONS = {
    sos: '../image/icon_alarm_sos.png',
    shout: '../image/icon_alarm_shout.png',
    nolife: '../image/icon_alarm_nolife.png'
  };

  /** 告警类型标题 */
  var ALARM_TITLES = {
    sos: 'SOS紧急呼叫',
    shout: '喊话报警',
    nolife: '无生命活动报警'
  };

  /* ---------------- 时间工具 ---------------- */
  function pad(value) {
    return String(value).length < 2 ? '0' + value : String(value);
  }

  /** 当天某个时刻的时间戳 */
  function todayAt(hour, minute) {
    var date = new Date();
    date.setHours(hour, minute, 0, 0);
    return date.getTime();
  }

  /** 历史日期时间戳（month 从 1 开始） */
  function dayAt(year, month, day, hour, minute) {
    return new Date(year, month - 1, day, hour || 0, minute || 0).getTime();
  }

  /**
   * 记录时间展示：当天显示 HH:mm，更早显示 YYYY/M/D
   * @param {Number} at 时间戳
   */
  function formatRecordTime(at) {
    var date = new Date(at);
    var now = new Date();

    var sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();

    if (sameDay) {
      return pad(date.getHours()) + ':' + pad(date.getMinutes());
    }
    return date.getFullYear() + '/' + (date.getMonth() + 1) + '/' + date.getDate();
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  /* ---------------- 数据 ---------------- */
  /**
   * 通话记录 mock
   * 字段：phone 号码 / relation 备注 / status answered|missed / duration 通话时长 / at 时间戳
   * TODO: 接入通话记录接口后替换
   */
  var CALL_RECORDS = [
    {
      id: 'c1',
      kind: 'call',
      phone: '17896756754',
      relation: '女儿',
      status: 'answered',
      duration: '1小时12分钟',
      at: todayAt(8, 20),
      unread: false
    },
    {
      id: 'c2',
      kind: 'call',
      phone: '17896756754',
      relation: '女儿',
      status: 'missed',
      duration: '',
      at: todayAt(7, 50),
      unread: true
    },
    {
      id: 'c3',
      kind: 'call',
      phone: '15678967542',
      relation: '儿子',
      status: 'answered',
      duration: '1小时12分钟',
      at: dayAt(2026, 11, 23, 15, 36),
      unread: false
    },
    {
      id: 'c4',
      kind: 'call',
      phone: '13876459088',
      relation: '女儿',
      status: 'missed',
      duration: '',
      at: dayAt(2026, 10, 11, 9, 12),
      unread: true
    }
  ];

  /**
   * 告警记录 mock
   * 字段：type sos|shout|nolife / at 时间戳 / unread 红点 / canCallBack 是否可回拨 / phone 回拨号码
   * TODO: 接入报警记录接口后替换
   */
  var ALARM_RECORDS = [
    {
      id: 'a1',
      kind: 'alarm',
      type: 'sos',
      at: dayAt(2026, 12, 4, 12, 30),
      unread: true,
      canCallBack: true,
      phone: '17896756754'
    },
    {
      id: 'a2',
      kind: 'alarm',
      type: 'shout',
      at: dayAt(2026, 12, 1, 18, 5),
      unread: false,
      canCallBack: false,
      phone: ''
    },
    {
      id: 'a3',
      kind: 'alarm',
      type: 'sos',
      at: dayAt(2026, 11, 14, 20, 41),
      unread: false,
      canCallBack: false,
      phone: ''
    },
    {
      id: 'a4',
      kind: 'alarm',
      type: 'sos',
      at: dayAt(2026, 10, 21, 3, 8),
      unread: false,
      canCallBack: false,
      phone: ''
    },
    {
      id: 'a5',
      kind: 'alarm',
      type: 'nolife',
      at: dayAt(2026, 8, 2, 22, 16),
      unread: false,
      canCallBack: false,
      phone: ''
    }
  ];

  /**
   * 历史记录数据骨架
   * TODO: 接入云网关通话 / 报警记录接口后，仅替换 load 的实现（返回 Promise<Array>）
   */
  var dataSource = {
    load: function () {
      return Promise.resolve(CALL_RECORDS.concat(ALARM_RECORDS));
    }
  };

  /* ---------------- 页面元素与状态 ---------------- */
  var tabsEl = document.getElementById('tabs');
  var recordList = document.getElementById('recordList');
  var emptyState = document.getElementById('emptyState');
  var toastTimer = null;
  var records = [];
  var currentTab = 'all';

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

  /* ---------------- 渲染 ---------------- */
  function sortByTimeDesc(list) {
    return list.slice().sort(function (a, b) {
      return b.at - a.at;
    });
  }

  function filterByTab(tab) {
    var list = sortByTimeDesc(records);
    if (tab === 'call' || tab === 'alarm') {
      return list.filter(function (item) {
        return item.kind === tab;
      });
    }
    return list;
  }

  function unreadDotHtml(item) {
    return item.unread ? '<span class="unread-dot"></span>' : '';
  }

  /** 通话记录卡片：号码 | 备注 + 状态标签 + 时长 */
  function callItemHtml(item) {
    var missed = item.status === 'missed';

    return (
      '<li class="record-item record-item--call">' +
      '<div class="record-icon">' +
      '<img src="../image/icon_contact_placeholder.png" alt="" />' +
      unreadDotHtml(item) +
      '</div>' +
      '<div class="record-body">' +
      '<p class="record-name' + (missed ? ' is-missed' : '') + '">' +
      escapeHtml(item.phone) +
      ' | ' +
      escapeHtml(item.relation) +
      '</p>' +
      '<div class="record-meta">' +
      '<span class="record-tag' + (missed ? ' is-missed' : '') + '">' +
      (missed ? '未接来电' : '已接通来电') +
      '</span>' +
      (item.duration ? '<span class="record-duration">' + escapeHtml(item.duration) + '</span>' : '') +
      '</div>' +
      '</div>' +
      '<span class="record-time">' + formatRecordTime(item.at) + '</span>' +
      '</li>'
    );
  }

  /** 告警记录卡片：标题 + 回拨按钮（未处理 SOS） */
  function alarmItemHtml(item) {
    var title = ALARM_TITLES[item.type] || '告警';
    var icon = ALARM_ICONS[item.type] || ALARM_ICONS.sos;
    var callBack = item.canCallBack
      ? '<button type="button" class="call-back" data-call-back="' + escapeHtml(item.id) + '">' +
        '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.5.6.6 0 1 .5 1 1V19c0 .6-.4 1-1 1C10.6 20 4 13.4 4 5c0-.6.4-1 1-1h2.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.5.1.4 0 .8-.2 1l-2.3 2.3z"/>' +
        '</svg>' +
        '回拨' +
        '</button>'
      : '';

    return (
      '<li class="record-item record-item--alarm">' +
      '<div class="record-icon">' +
      '<img src="' + icon + '" alt="" />' +
      unreadDotHtml(item) +
      '</div>' +
      '<div class="record-body">' +
      '<div class="alarm-line">' +
      '<p class="record-name">' + escapeHtml(title) + '</p>' +
      callBack +
      '</div>' +
      '</div>' +
      '<span class="record-time">' + formatRecordTime(item.at) + '</span>' +
      '</li>'
    );
  }

  function render() {
    var list = filterByTab(currentTab);
    var empty = list.length === 0;

    recordList.innerHTML = list
      .map(function (item) {
        return item.kind === 'call' ? callItemHtml(item) : alarmItemHtml(item);
      })
      .join('');

    recordList.classList.toggle('is-hidden', empty);
    emptyState.classList.toggle('is-hidden', !empty);
  }

  /* ---------------- 分类切换 ---------------- */
  function setTab(tab) {
    var next = tab === 'call' || tab === 'alarm' ? tab : 'all';
    if (next === currentTab) {
      render();
      return;
    }
    currentTab = next;

    Array.prototype.forEach.call(tabsEl.querySelectorAll('.tab'), function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-tab') === currentTab);
    });

    // 同步地址栏参数，刷新后仍停留在当前分类
    if (window.history && typeof window.history.replaceState === 'function') {
      var url = window.location.pathname + (currentTab === 'all' ? '' : '?tab=' + currentTab);
      window.history.replaceState(null, '', url);
    }

    render();
  }

  function bindTabs() {
    tabsEl.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== tabsEl) {
        if (target.classList && target.classList.contains('tab')) {
          setTab(target.getAttribute('data-tab'));
          return;
        }
        target = target.parentNode;
      }
    });
  }

  /** 读取地址栏 ?tab=call|alarm */
  function readTabFromQuery() {
    var match = /[?&]tab=([^&]+)/.exec(window.location.search);
    var tab = match ? decodeURIComponent(match[1]) : '';
    return tab === 'call' || tab === 'alarm' ? tab : 'all';
  }

  /* ---------------- 回拨 ---------------- */
  /**
   * 回拨未处理的 SOS 告警
   * TODO: 移动爱家暂未提供通话 / 回拨 API，先唤起系统拨号；接口就绪后替换此处实现
   */
  function callBack(id) {
    var item = null;

    for (var i = 0; i < records.length; i++) {
      if (records[i].id === id) {
        item = records[i];
        break;
      }
    }

    if (!item || !item.phone) return;

    toast('正在拨打 ' + item.phone);
    window.location.href = 'tel:' + item.phone;
  }

  function bindListEvents() {
    recordList.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== recordList) {
        if (target.getAttribute && target.getAttribute('data-call-back')) {
          callBack(target.getAttribute('data-call-back'));
          return;
        }
        target = target.parentNode;
      }
    });
  }

  /* ---------------- 顶部导航 ---------------- */
  /** 页面级返回处理，返回 true 表示继续返回上一页 */
  function handleBack() {
    // TODO: 如需二次确认，在此拦截并 return false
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

    currentTab = readTabFromQuery();
    Array.prototype.forEach.call(tabsEl.querySelectorAll('.tab'), function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-tab') === currentTab);
    });

    bindHeader();
    bindTabs();
    bindListEvents();

    dataSource
      .load()
      .then(function (list) {
        records = list || [];
        render();
      })
      .catch(function (error) {
        console.error('[history] 加载历史记录失败：', error);
        records = [];
        render();
      });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
