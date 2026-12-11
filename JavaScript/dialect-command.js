/**
 * 语音指令设置页（原方言命令录入）
 */
(function () {
  'use strict';

  var TITLE = '语音指令设置';

  var COMMANDS = ['开灯', '关灯', '调亮', '调暗', '时间', '日期', '天气'];

  var MIC_SVG =
    '<svg class="cmd-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
    ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="9" y="3" width="6" height="10.5" rx="3" />' +
    '<path d="M5.5 11a6.5 6.5 0 0 0 13 0" />' +
    '<path d="M12 17.5V21" /></svg>';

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

  /* ---------------- 命令词列表 ---------------- */
  function renderCommands() {
    var list = document.getElementById('cmdList');

    COMMANDS.forEach(function (command) {
      var li = document.createElement('li');
      li.className = 'cmd-item';
      li.innerHTML =
        MIC_SVG +
        '<span class="cmd-label">' + command + '</span>' +
        '<button type="button" class="set-btn" data-name="' + command + '">设置</button>';

      list.appendChild(li);
    });
  }

  /* ---------------- 设置方言命令 ---------------- */
  function startRecording(name) {
    // TODO: 调用方言命令录入对应的管控命令（fetchDeviceControlParam），由设备播报语音提示
    toast('请按设备语音提示录入「' + name + '」');
  }

  /* ---------------- 顶部导航 ---------------- */
  function handleBack() {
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
    document.querySelector('.cmd-main').addEventListener('click', function (event) {
      var btn = event.target.closest('.set-btn');
      if (!btn) return;
      startRecording(btn.getAttribute('data-name'));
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
    renderCommands();
    bindActions();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
