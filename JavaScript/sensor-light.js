/**
 * 感应灯设置（开关 / 感应时间 / 亮灯时长）
 */
(function () {
  'use strict';

  var TITLE = '感应灯设置';
  var ROW_HEIGHT = 40;
  var HOUR_COUNT = 24;
  var MINUTE_COUNT = 60;
  var DURATION_OPTIONS = [
    { value: 15, label: '15秒' },
    { value: 30, label: '30秒' },
    { value: 60, label: '60秒' },
    { value: 120, label: '120秒' }
  ];

  /**
   * 感应灯相关物模型参数
   * TODO: 当前物模型（JavaScript/device-model.js）未定义感应灯字段，接口补齐后替换为真实参数名
   */
  var PARAMS = {
    on: 'sensorLightSwitch',
    startTime: 'sensorLightStart',
    endTime: 'sensorLightEnd',
    duration: 'sensorLightDuration'
  };

  /** 页面状态；TODO: 接入设备数据后改为查询结果 */
  var state = {
    on: true,
    startHour: 21,
    startMinute: 0,
    endHour: 23,
    endMinute: 0,
    duration: 30
  };

  /** 弹层内待确认的值 */
  var pendingDuration = state.duration;

  var toastTimer = null;

  function pad(value) {
    return value < 10 ? '0' + value : String(value);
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

  /* ---------------- 时间轮盘 ---------------- */
  /**
   * 创建循环轮盘
   * @param {String} id 容器 id
   * @param {Number} total 取值个数（24 或 60）
   */
  function createWheel(id, total) {
    var el = document.getElementById(id);
    var loop = 3;
    var html = '';
    var activeIndex = -1;
    var idleTimer = null;

    for (var copy = 0; copy < loop; copy++) {
      for (var i = 0; i < total; i++) {
        html += '<div class="wheel-item" data-value="' + i + '">' + pad(i) + '</div>';
      }
    }

    el.innerHTML = '<div class="wheel-inner">' + html + '</div>';

    var items = el.querySelectorAll('.wheel-item');

    function updateActive() {
      var index = Math.round(el.scrollTop / ROW_HEIGHT);
      if (index === activeIndex) return;

      if (activeIndex >= 0 && items[activeIndex]) {
        items[activeIndex].classList.remove('is-active');
      }
      if (items[index]) items[index].classList.add('is-active');
      activeIndex = index;
    }

    function getValue() {
      var index = Math.round(el.scrollTop / ROW_HEIGHT);
      return ((index % total) + total) % total;
    }

    function setValue(value) {
      var index = ((value % total) + total) % total;
      el.scrollTop = (total + index) * ROW_HEIGHT;
      updateActive();
    }

    /** 滚动结束后回到中间那一份数据，保证可无限循环选择 */
    function recenter() {
      var index = Math.round(el.scrollTop / ROW_HEIGHT);
      var value = ((index % total) + total) % total;
      var normalized = total + value;

      if (index !== normalized) {
        el.scrollTop = normalized * ROW_HEIGHT;
        updateActive();
      }
    }

    el.addEventListener('scroll', function () {
      updateActive();
      clearTimeout(idleTimer);
      idleTimer = setTimeout(recenter, 140);
    });

    return {
      setValue: setValue,
      getValue: getValue
    };
  }

  var wheels = null;

  function initWheels() {
    if (wheels) return;
    wheels = {
      startHour: createWheel('wheelStartHour', HOUR_COUNT),
      startMinute: createWheel('wheelStartMinute', MINUTE_COUNT),
      endHour: createWheel('wheelEndHour', HOUR_COUNT),
      endMinute: createWheel('wheelEndMinute', MINUTE_COUNT)
    };
  }

  /* ---------------- 展示与下发 ---------------- */
  function render() {
    document.getElementById('sensorSwitch').classList.toggle('is-on', state.on);
    document.getElementById('sensorSwitch').setAttribute('aria-checked', String(state.on));

    document.getElementById('timeValue').textContent =
      pad(state.startHour) + ':' + pad(state.startMinute) +
      '~' +
      pad(state.endHour) + ':' + pad(state.endMinute);

    var durationText = state.duration + '秒';
    for (var i = 0; i < DURATION_OPTIONS.length; i++) {
      if (DURATION_OPTIONS[i].value === state.duration) {
        durationText = DURATION_OPTIONS[i].label;
        break;
      }
    }
    document.getElementById('durationValue').textContent = durationText;
  }

  /**
   * 下发感应灯设置
   * 物模型字段就绪前只在本地生效，避免下发无效参数
   */
  function sendSettings() {
    var model = window.DEVICE_MODEL || {};
    var missing = Object.keys(PARAMS).filter(function (key) {
      return !model[PARAMS[key]];
    });

    if (missing.length) {
      console.warn('[sensor] 物模型暂未定义感应灯参数，仅本地生效：', missing.join('、'));
      return Promise.resolve(null);
    }

    var controlParam = {
      parameters: {
        param: [
          { name: PARAMS.on, content: state.on ? '1' : '0', index: '0' },
          {
            name: PARAMS.startTime,
            content: pad(state.startHour) + ':' + pad(state.startMinute),
            index: '1'
          },
          {
            name: PARAMS.endTime,
            content: pad(state.endHour) + ':' + pad(state.endMinute),
            index: '2'
          },
          { name: PARAMS.duration, content: String(state.duration), index: '3' }
        ]
      }
    };

    return window.appBridge
      .fetchDeviceControlParam(controlParam)
      .then(function (result) {
        if (String(result && result.resultCode) !== '0') {
          toast((result && result.resultCodeDesc) || '设置失败');
        }
        return result;
      })
      .catch(function (error) {
        console.error('[sensor] fetchDeviceControlParam 调用失败：', error);
        toast('设置失败');
      });
  }

  /* ---------------- 开关 ---------------- */
  function bindSwitch() {
    document.getElementById('sensorSwitch').addEventListener('click', function () {
      state.on = !state.on;
      render();
      sendSettings();
    });
  }

  /* ---------------- 感应时间弹层 ---------------- */
  function openTimeSheet() {
    initWheels();
    document.getElementById('timeMask').classList.remove('is-hidden');

    // 强制回流，确保 display:none 取消后 scrollTop 赋值生效
    void document.getElementById('timePicker').offsetHeight;

    wheels.startHour.setValue(state.startHour);
    wheels.startMinute.setValue(state.startMinute);
    wheels.endHour.setValue(state.endHour);
    wheels.endMinute.setValue(state.endMinute);
  }

  function closeTimeSheet() {
    document.getElementById('timeMask').classList.add('is-hidden');
  }

  function confirmTime() {
    state.startHour = wheels.startHour.getValue();
    state.startMinute = wheels.startMinute.getValue();
    state.endHour = wheels.endHour.getValue();
    state.endMinute = wheels.endMinute.getValue();

    render();
    closeTimeSheet();
    sendSettings();
  }

  /* ---------------- 亮灯时长弹层 ---------------- */
  function renderDurationOptions() {
    var list = document.getElementById('durationList');
    if (list.children.length) return;

    DURATION_OPTIONS.forEach(function (option) {
      var li = document.createElement('li');
      li.className = 'sheet-item';
      li.setAttribute('role', 'radio');
      li.setAttribute('data-value', String(option.value));
      li.innerHTML = '<span>' + option.label + '</span>';

      li.addEventListener('click', function () {
        pendingDuration = option.value;
        syncDurationOptions();
      });

      list.appendChild(li);
    });
  }

  function syncDurationOptions() {
    var items = document.querySelectorAll('#durationList .sheet-item');

    Array.prototype.forEach.call(items, function (item) {
      var checked = Number(item.getAttribute('data-value')) === pendingDuration;
      item.classList.toggle('is-pending', checked);
      item.setAttribute('aria-checked', String(checked));
    });
  }

  function openDurationSheet() {
    pendingDuration = state.duration;
    renderDurationOptions();
    syncDurationOptions();
    document.getElementById('durationMask').classList.remove('is-hidden');
  }

  function closeDurationSheet() {
    pendingDuration = state.duration;
    document.getElementById('durationMask').classList.add('is-hidden');
  }

  function confirmDuration() {
    var changed = pendingDuration !== state.duration;
    state.duration = pendingDuration;

    render();
    closeDurationSheet();

    if (changed) sendSettings();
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
    bindSwitch();

    document.getElementById('rowTime').addEventListener('click', openTimeSheet);
    document.getElementById('timeClose').addEventListener('click', closeTimeSheet);
    document.getElementById('timeConfirm').addEventListener('click', confirmTime);

    document.getElementById('rowDuration').addEventListener('click', openDurationSheet);
    document.getElementById('durationClose').addEventListener('click', closeDurationSheet);
    document.getElementById('durationConfirm').addEventListener('click', confirmDuration);

    // 点击遮罩空白处关闭弹层
    document.getElementById('timeMask').addEventListener('click', function (event) {
      if (event.target === this) closeTimeSheet();
    });
    document.getElementById('durationMask').addEventListener('click', function (event) {
      if (event.target === this) closeDurationSheet();
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
