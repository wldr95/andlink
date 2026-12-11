/**
 * 亮度调节页
 */
(function () {
  'use strict';

  var TITLE = '亮灯调节设置';
  var BRIGHTNESS_OPTIONS = [20, 40, 60, 80, 100];
  var PARAM_NAME = 'lightBrightness';

  /** 当前亮度值；TODO: 接入设备/云端后改为查询结果 */
  var currentBrightness = 20;
  /** 弹层内待确认的亮度 */
  var pendingBrightness = 20;

  /* ---------------- 轻提示 ---------------- */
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

  /* ---------------- 亮度选择弹层 ---------------- */
  function syncPending() {
    var items = document.querySelectorAll('#brightnessList .sheet-item');

    Array.prototype.forEach.call(items, function (item, index) {
      var checked = BRIGHTNESS_OPTIONS[index] === pendingBrightness;
      item.classList.toggle('is-pending', checked);
      item.setAttribute('aria-checked', String(checked));
    });
  }

  function renderOptions() {
    var list = document.getElementById('brightnessList');
    if (list.children.length) return;

    BRIGHTNESS_OPTIONS.forEach(function (value) {
      var li = document.createElement('li');
      li.className = 'sheet-item';
      li.setAttribute('role', 'radio');
      li.innerHTML = '<span>' + value + '%</span>';

      li.addEventListener('click', function () {
        pendingBrightness = value;
        syncPending();
      });

      list.appendChild(li);
    });
  }

  function openSheet() {
    pendingBrightness = currentBrightness;
    renderOptions();
    syncPending();
    document.getElementById('sheetMask').classList.remove('is-hidden');
  }

  function closeSheet() {
    pendingBrightness = currentBrightness;
    document.getElementById('sheetMask').classList.add('is-hidden');
  }

  /* ---------------- 亮度展示与下发 ---------------- */
  function renderBrightness() {
    document.getElementById('brightnessValue').textContent = currentBrightness + '%';
  }

  /** 构造获取设备当前参数的入参：{ parameters: { param: [{ name, index }] } } */
  function buildCurrentParam() {
    return {
      parameters: {
        param: [{ name: PARAM_NAME, index: '0' }]
      }
    };
  }

  /** 从返回结果中取出参数数组（兼容 data 包裹等结构） */
  function extractParams(result) {
    if (!result) return [];

    var candidates = [
      result.parameters && result.parameters.param,
      result.data && result.data.parameters && result.data.parameters.param,
      result.data && result.data.param,
      result.param
    ];

    for (var i = 0; i < candidates.length; i++) {
      if (Array.isArray(candidates[i])) return candidates[i];
    }
    return [];
  }

  /** 查询设备当前亮度并展示 */
  function loadBrightness() {
    return window.appBridge
      .fetchDeviceCurrentParam(buildCurrentParam())
      .then(function (result) {
        if (String(result && result.resultCode) !== '0') {
          console.warn('[brightness] 查询亮度失败：', result);
          return;
        }

        var params = extractParams(result);
        for (var i = 0; i < params.length; i++) {
          if (params[i] && params[i].name === PARAM_NAME) {
            var value = parseInt(params[i].content, 10);
            if (!isNaN(value)) {
              currentBrightness = value;
              pendingBrightness = value;
              renderBrightness();
              syncPending();
            }
            break;
          }
        }
      })
      .catch(function (error) {
        console.warn('[brightness] fetchDeviceCurrentParam 调用失败：', error);
      });
  }

  /** 下发亮度管控命令：{ parameters: { param: [{ name, content, index }] } } */
  function sendBrightness(value) {
    var controlParam = {
      parameters: {
        param: [{ name: PARAM_NAME, content: String(value), index: '0' }]
      }
    };

    return window.appBridge
      .fetchDeviceControlParam(controlParam)
      .then(function (result) {
        if (String(result && result.resultCode) !== '0') {
          toast((result && result.resultCodeDesc) || '亮度设置失败');
        }
        return result;
      })
      .catch(function (error) {
        console.error('[brightness] fetchDeviceControlParam 调用失败：', error);
        toast('亮度设置失败');
      });
  }

  /** 确认下发所选亮度 */
  function confirmBrightness() {
    if (pendingBrightness === currentBrightness) {
      closeSheet();
      return;
    }

    var value = pendingBrightness;
    currentBrightness = value;
    renderBrightness();
    closeSheet();
    // TODO: 接入后端后改为以下发结果为准，失败时回滚为原亮度
    sendBrightness(value);
  }

  /* ---------------- 顶部导航 ---------------- */
  function handleBack() {
    if (!document.getElementById('sheetMask').classList.contains('is-hidden')) {
      closeSheet();
      return false;
    }
    return true;
  }

  function bindHeader() {
    document.getElementById('btnBack').addEventListener('click', function () {
      if (handleBack()) {
        window.appBridge.back('./settings.html');
      }
    });
  }

  function bindActions() {
    document.getElementById('rowBrightness').addEventListener('click', function () {
      openSheet();
    });

    document.getElementById('sheetClose').addEventListener('click', closeSheet);

    document.getElementById('sheetConfirm').addEventListener('click', confirmBrightness);

    document.getElementById('sheetMask').addEventListener('click', function (event) {
      if (event.target === event.currentTarget) closeSheet();
    });
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    window.appBridge.setTitle(TITLE).catch(function () {});

    // 拦截系统返回键，交由页面统一处理
    window.appBridge
      .interceptBack(function () {
        if (handleBack()) {
          window.appBridge.back('./settings.html');
        }
      })
      .catch(function () {});

    bindHeader();
    bindActions();
    renderBrightness();
    // 进入页面查询当前亮度并展示
    loadBrightness();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
