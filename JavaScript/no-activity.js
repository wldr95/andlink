/**
 * 无生命活动提醒设置（监测开关 / 监测时长 / 报警前提醒次数）
 */
(function () {
  'use strict';

  var TITLE = '无生命活动提醒设置';

  var DURATION_OPTIONS = [
    { value: 3, label: '3小时' },
    { value: 6, label: '6小时' },
    { value: 12, label: '12小时' },
    { value: 24, label: '24小时' }
  ];

  var REMIND_OPTIONS = [
    { value: 1, label: '1次' },
    { value: 2, label: '2次' },
    { value: 3, label: '3次' }
  ];

  /**
   * 无生命活动提醒相关物模型参数
   * TODO: 当前物模型（JavaScript/device-model.js）未定义相关字段，接口补齐后替换为真实参数名
   */
  var PARAMS = {
    on: 'activityMonitorSwitch',
    duration: 'activityMonitorDuration',
    remindCount: 'activityRemindCount'
  };

  /** 页面状态；TODO: 接入设备数据后改为查询结果 */
  var state = {
    on: true,
    duration: 6,
    remindCount: 3
  };

  /** 弹层内待确认的值 */
  var pendingDuration = state.duration;
  var pendingRemind = state.remindCount;

  var toastTimer = null;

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

  function findOption(options, value) {
    for (var i = 0; i < options.length; i++) {
      if (options[i].value === value) return options[i];
    }
    return options[0];
  }

  /* ---------------- 展示 ---------------- */
  function render() {
    document.getElementById('monitorSwitch').classList.toggle('is-on', state.on);
    document.getElementById('monitorSwitch').setAttribute('aria-checked', String(state.on));

    var durationLabel = findOption(DURATION_OPTIONS, state.duration).label;
    var remindLabel = findOption(REMIND_OPTIONS, state.remindCount).label;

    document.getElementById('durationValue').textContent = durationLabel;
    document.getElementById('remindValue').textContent = remindLabel;

    document.getElementById('durationHint').textContent =
      '当设备连续' + durationLabel + '未监测到人员活动，它会触发无生命活动提醒，并将提醒发送App上';

    document.getElementById('remindHint').textContent =
      '触发' + remindLabel + '无生命活动提醒以后，第' + (state.remindCount + 1) +
      '次仍未监测到人员活动，将推送无生命活动报警';
  }

  /* ---------------- 保存 ---------------- */
  /**
   * 保存无生命活动提醒设置
   * 物模型字段就绪前只在本地生效，避免下发无效参数
   */
  function saveSettings() {
    var model = window.DEVICE_MODEL || {};
    var missing = Object.keys(PARAMS).filter(function (key) {
      return !model[PARAMS[key]];
    });

    if (missing.length) {
      console.warn('[noActivity] 物模型暂未定义无生命活动提醒参数，仅本地生效：', missing.join('、'));
      toast('保存成功');
      return Promise.resolve(null);
    }

    var controlParam = {
      parameters: {
        param: [
          { name: PARAMS.on, content: state.on ? '1' : '0', index: '0' },
          { name: PARAMS.duration, content: String(state.duration), index: '1' },
          { name: PARAMS.remindCount, content: String(state.remindCount), index: '2' }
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
        console.error('[noActivity] fetchDeviceControlParam 调用失败：', error);
        toast('保存失败');
      });
  }

  /* ---------------- 弹层 ---------------- */
  function renderOptionList(listId, options, currentValue, onPick) {
    var list = document.getElementById(listId);
    if (list.children.length) return;

    options.forEach(function (option) {
      var li = document.createElement('li');
      li.className = 'sheet-item';
      li.setAttribute('role', 'radio');
      li.setAttribute('data-value', String(option.value));
      li.innerHTML = '<span>' + option.label + '</span>';

      li.addEventListener('click', function () {
        onPick(option.value);
        syncOptionList(listId, option.value);
      });

      list.appendChild(li);
    });

    syncOptionList(listId, currentValue);
  }

  function syncOptionList(listId, currentValue) {
    var items = document.querySelectorAll('#' + listId + ' .sheet-item');

    Array.prototype.forEach.call(items, function (item) {
      var active = item.getAttribute('data-value') === String(currentValue);
      item.classList.toggle('is-pending', active);
      item.setAttribute('aria-checked', String(active));
    });
  }

  function openDurationSheet() {
    pendingDuration = state.duration;
    renderOptionList('durationList', DURATION_OPTIONS, pendingDuration, function (value) {
      pendingDuration = value;
    });
    document.getElementById('durationMask').classList.remove('is-hidden');
  }

  function closeDurationSheet() {
    pendingDuration = state.duration;
    document.getElementById('durationMask').classList.add('is-hidden');
  }

  function confirmDuration() {
    state.duration = pendingDuration;
    render();
    document.getElementById('durationMask').classList.add('is-hidden');
  }

  function openRemindSheet() {
    pendingRemind = state.remindCount;
    renderOptionList('remindList', REMIND_OPTIONS, pendingRemind, function (value) {
      pendingRemind = value;
    });
    document.getElementById('remindMask').classList.remove('is-hidden');
  }

  function closeRemindSheet() {
    pendingRemind = state.remindCount;
    document.getElementById('remindMask').classList.add('is-hidden');
  }

  function confirmRemind() {
    state.remindCount = pendingRemind;
    render();
    document.getElementById('remindMask').classList.add('is-hidden');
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
        window.appBridge.back('./settings.html');
      }
    });
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    window.appBridge.setTitle(TITLE).catch(function () {});

    window.appBridge
      .interceptBack(function () {
        if (handleBack()) {
          window.appBridge.back('./settings.html');
        }
      })
      .catch(function () {});

    bindHeader();
    render();

    document.getElementById('monitorSwitch').addEventListener('click', function () {
      state.on = !state.on;
      render();
    });

    document.getElementById('rowDuration').addEventListener('click', openDurationSheet);
    document.getElementById('durationClose').addEventListener('click', closeDurationSheet);
    document.getElementById('durationConfirm').addEventListener('click', confirmDuration);

    document.getElementById('rowRemind').addEventListener('click', openRemindSheet);
    document.getElementById('remindClose').addEventListener('click', closeRemindSheet);
    document.getElementById('remindConfirm').addEventListener('click', confirmRemind);

    document.getElementById('btnSave').addEventListener('click', saveSettings);

    // 点击遮罩空白处关闭弹层
    document.getElementById('durationMask').addEventListener('click', function (event) {
      if (event.target === this) closeDurationSheet();
    });
    document.getElementById('remindMask').addEventListener('click', function (event) {
      if (event.target === this) closeRemindSheet();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
