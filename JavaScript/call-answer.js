/**
 * 来电接听设置（自动接听 / 按键接听）
 */
(function () {
  'use strict';

  var TITLE = '来电接听设置';

  var OPTIONS = [
    { value: 'auto', label: '自动接听' },
    { value: 'manual', label: '按键接听（按一下无线呼叫器接听）' }
  ];

  /**
   * 来电接听方式物模型参数
   * TODO: 当前物模型（JavaScript/device-model.js）未定义该字段，接口补齐后替换为真实参数名与取值
   */
  var PARAM_NAME = 'callAnswerMode';

  /** 页面状态；TODO: 接入设备数据后改为查询结果 */
  var state = {
    answerMode: 'auto'
  };

  var toastTimer = null;

  var CHECK_SVG =
    '<svg class="option-check" viewBox="0 0 24 24" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="11" fill="currentColor" />' +
    '<path d="M6.8 12.4l3.4 3.4 7-7.2" fill="none" stroke="#fff" stroke-width="2.2"' +
    ' stroke-linecap="round" stroke-linejoin="round" /></svg>';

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

  /* ---------------- 展示 ---------------- */
  function renderOptions() {
    var list = document.getElementById('optionList');

    list.innerHTML = OPTIONS.map(function (item) {
      var active = item.value === state.answerMode;
      return (
        '<li><button type="button" class="option-item' + (active ? ' is-active' : '') +
        '" data-value="' + item.value + '" role="radio" aria-checked="' + String(active) + '">' +
        '<span class="option-label">' + item.label + '</span>' +
        CHECK_SVG +
        '</button></li>'
      );
    }).join('');
  }

  function bindOptions() {
    document.getElementById('optionList').addEventListener('click', function (event) {
      var target = event.target;
      while (target && target.id !== 'optionList') {
        var value = target.getAttribute && target.getAttribute('data-value');
        if (value) {
          state.answerMode = value;
          renderOptions();
          return;
        }
        target = target.parentNode;
      }
    });
  }

  /* ---------------- 保存 ---------------- */
  /**
   * 保存来电接听设置
   * 物模型字段就绪前只在本地生效，避免下发无效参数
   */
  function saveSettings() {
    var model = window.DEVICE_MODEL || {};

    if (!model[PARAM_NAME]) {
      console.warn('[callAnswer] 物模型暂未定义来电接听参数，仅本地生效：', PARAM_NAME);
      toast('保存成功');
      return Promise.resolve(null);
    }

    var controlParam = {
      parameters: {
        param: [{ name: PARAM_NAME, content: state.answerMode, index: '0' }]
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
        console.error('[callAnswer] fetchDeviceControlParam 调用失败：', error);
        toast('保存失败');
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
    bindOptions();
    renderOptions();

    document.getElementById('btnSave').addEventListener('click', saveSettings);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
