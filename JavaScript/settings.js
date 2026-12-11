/**
 * 设置（功能入口列表）
 */
(function () {
  'use strict';

  var PAGE_TITLE = '设置';

  /**
   * 设置项配置
   * key 与后续子页面一一对应，子页面就绪后在 openSetting 中补充跳转即可
   */
  var SETTING_ITEMS = [
    {
      key: 'brightness',
      title: '亮灯调节设置',
      desc: '调节开灯时的默认亮度'
    },
    {
      key: 'sensorLight',
      title: '感应灯设置',
      desc: '设置夜间感应到人时亮灯时长'
    },
    {
      key: 'shoutAlarm',
      title: '喊话报警设置',
      desc: '设置喊话报警的关键词、次数与灵敏度'
    },
    {
      key: 'voiceCommand',
      title: '语音指令设置',
      desc: '设置新的语音唤醒词、控制指令，如开灯、关灯等'
    },
    {
      key: 'noActivity',
      title: '无生命活动提醒设置',
      desc: '家中长者长时间无活动时自动提醒'
    },
    {
      key: 'callAnswer',
      title: '来电接听设置',
      desc: '来电时播报语音提醒后，设置自动接听或按键接听'
    }
  ];

  var listEl = document.getElementById('settingList');
  var toastTimer = null;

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

  function render() {
    listEl.innerHTML = SETTING_ITEMS.map(function (item) {
      return (
        '<li>' +
        '<button type="button" class="setting-item" data-key="' + escapeHtml(item.key) + '">' +
        '<span class="setting-text">' +
        '<span class="setting-title">' + escapeHtml(item.title) + '</span>' +
        '<span class="setting-desc">' + escapeHtml(item.desc) + '</span>' +
        '</span>' +
        '<svg class="setting-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
        ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9 18l6-6-6-6" />' +
        '</svg>' +
        '</button>' +
        '</li>'
      );
    }).join('');
  }

  /**
   * 设置项路由表：key -> 子页面地址
   * 新增子页面时在此追加一条即可；未配置的子项点击后给出占位提示
   */
  var ROUTES = {
    brightness: './brightness.html',
    sensorLight: './sensor-light.html',
    shoutAlarm: './shout-alarm.html',
    voiceCommand: './dialect-command.html',
    noActivity: './no-activity.html',
    callAnswer: './call-answer.html'
  };

  /**
   * 打开设置项
   */
  function openSetting(key) {
    var url = ROUTES[key];

    if (!url) {
      console.warn('[settings] 设置项暂未接入子页面：', key);
      toast('功能开发中，敬请期待');
      return;
    }

    window.location.href = url;
  }

  function bindList() {
    listEl.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== listEl) {
        if (target.getAttribute && target.getAttribute('data-key')) {
          openSetting(target.getAttribute('data-key'));
          return;
        }
        target = target.parentNode;
      }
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
    window.appBridge.setTitle(PAGE_TITLE).catch(function () {});

    window.appBridge
      .interceptBack(function () {
        if (handleBack()) {
          window.appBridge.back('../index.html');
        }
      })
      .catch(function () {});

    render();
    bindList();
    bindHeader();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
