/**
 * 首页交互逻辑
 */
(function () {
  'use strict';

  var PAGE_TITLE = '智能守护夜灯';

  /** 通话记录 mock；TODO: 接入通话记录接口后替换 */
  var CALL_RECORDS = [
    { tag: '已接通', type: 'success', text: '2334545656', time: '2026-12-01 23:55' },
    { tag: '已接通', type: 'warn', text: '2334545656', time: '2026-12-01 23:55' }
  ];

  /** 告警记录 mock；TODO: 接入报警记录接口后替换 */
  var ALARM_RECORDS = [
    { tag: 'SOS', type: 'danger', text: 'SOS紧急呼叫', time: '2026-12-01 23:55' },
    { tag: '喊话', type: 'danger', text: '喊话报警', time: '2026-12-01 23:55' }
  ];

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

  /* ---------------- 记录列表 ---------------- */
  /**
   * 渲染记录列表
   * @param {HTMLElement} listEl 列表容器
   * @param {Array<{tag: String, type: String, text: String, time: String}>} records
   */
  function renderRecords(listEl, records) {
    if (!listEl) return;

    listEl.innerHTML = records
      .map(function (item) {
        return (
          '<li class="record-item">' +
          '<div class="record-line">' +
          '<span class="record-tag record-tag--' + item.type + '">' + item.tag + '</span>' +
          '<span class="record-text">' + item.text + '</span>' +
          '</div>' +
          '<p class="record-time">' + item.time + '</p>' +
          '</li>'
        );
      })
      .join('');
  }

  /* ---------------- 设备状态 ---------------- */
  /**
   * 更新状态标签
   * @param {String} tagId 标签容器 id
   * @param {String} iconId 图标 id
   * @param {String} textId 文案 id
   * @param {Boolean} active 是否高亮
   * @param {String} iconSrc 图标地址
   * @param {String} text 文案
   */
  function updateTag(tagId, iconId, textId, active, iconSrc, text) {
    var tagEl = document.getElementById(tagId);
    var iconEl = document.getElementById(iconId);
    var textEl = document.getElementById(textId);

    if (tagEl) tagEl.classList.toggle('is-off', !active);
    if (iconEl) iconEl.src = iconSrc;
    if (textEl) textEl.textContent = text;
  }

  /**
   * 设置设备展示状态
   * 默认静态展示「在线 + 已开灯」，接入设备数据后调用本方法切换
   * @param {{online?: Boolean, lightOn?: Boolean}} state
   */
  function setDeviceState(state) {
    var next = state || {};
    var online = next.online !== false;
    var lightOn = next.lightOn !== false;

    updateTag(
      'onlineTag',
      'onlineIcon',
      'onlineText',
      online,
      online ? './image/icon_status_link_on.png' : './image/icon_status_offline.png',
      online ? '在线' : '离线'
    );

    updateTag(
      'lightTag',
      'lightIcon',
      'lightText',
      lightOn,
      lightOn ? './image/icon_status_light_on.png' : './image/icon_status_light_off.png',
      lightOn ? '已开灯' : '已关灯'
    );
  }

  /* ---------------- 操作项点击事件 ---------------- */
  /**
   * 按操作项的物模型配置构造管控命令入参
   * 结构：{ parameters: { param: [{ name, content, index }] } }
   * @param {String} actionKey 操作项标识（data-action）
   */
  function buildControlParam(actionKey) {
    var params = (window.ACTION_MODEL && window.ACTION_MODEL[actionKey]) || [];

    return {
      parameters: {
        param: params.map(function (item, i) {
          return {
            name: item.name,
            content: String(item.content),
            index: String(item.index != null ? item.index : i)
          };
        })
      }
    };
  }

  /**
   * 发送设备管控命令参数（fetchDeviceControlParam）
   * 返回：{ resultCode, resultCodeMessage, resultCodeDesc }，resultCode 为 '0' 表示成功
   * @param {Object} controlParam 管控命令入参
   */
  function fetchControlParam(controlParam) {
    return window.appBridge
      .fetchDeviceControlParam(controlParam)
      .then(function (result) {
        if (String(result && result.resultCode) !== '0') {
          toast((result && result.resultCodeDesc) || '设备控制指令发送失败');
        }
        return result;
      })
      .catch(function (error) {
        console.error('[main] fetchDeviceControlParam 调用失败：', error);
        toast('设备控制指令发送失败');
      });
  }

  /**
   * 发送操作项对应的管控命令
   * @param {String} actionKey 操作项标识（data-action）
   */
  function sendControlCommand(actionKey) {
    var params = (window.ACTION_MODEL && window.ACTION_MODEL[actionKey]) || [];

    if (!params.length) {
      // 该操作项还没有物模型参数（如跳转类功能），不发起管控命令
      return Promise.resolve();
    }

    return fetchControlParam(buildControlParam(actionKey));
  }

  /* ---------------- 灯状态查询 ---------------- */
  /** 构造获取设备当前参数的入参：{ parameters: { param: [{ name, index }] } } */
  function buildCurrentParam() {
    var names = window.STATUS_QUERY_PARAMS || [];

    return {
      parameters: {
        param: names.map(function (name, i) {
          return { name: name, index: String(i) };
        })
      }
    };
  }

  /** 取出返回结果中的参数数组（兼容 data 包裹等结构） */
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

  /** 查询灯状态并更新页面展示 */
  function loadLightStatus() {
    return window.appBridge
      .fetchDeviceCurrentParam(buildCurrentParam())
      .then(function (result) {
        if (String(result && result.resultCode) !== '0') {
          console.warn('[main] 查询灯状态失败：', result);
          return;
        }

        var values = {};
        extractParams(result).forEach(function (item) {
          if (item && item.name) values[item.name] = item.content;
        });

        if (values.lightStatus != null) {
          setDeviceState({ online: true, lightOn: String(values.lightStatus) === '1' });
        }
      })
      .catch(function (error) {
        console.warn('[main] fetchDeviceCurrentParam 调用失败：', error);
      });
  }

  /** 一键开灯 */
  function onLightOn() {
    sendControlCommand('lightOn').then(loadLightStatus);
  }

  /** 一键关灯 */
  function onLightOff() {
    sendControlCommand('lightOff').then(loadLightStatus);
  }

  /** 通话记录（历史记录页 - 通话 tab） */
  function onCallLog() {
    window.location.href = './html/history.html?tab=call';
  }

  /** 告警记录（历史记录页 - 告警 tab） */
  function onAlarmLog() {
    window.location.href = './html/history.html?tab=alarm';
  }

  /** 闹钟提醒 */
  function onAlarmClock() {
    window.location.href = './html/alarm.html';
  }

  /** 设置 */
  function onSettings() {
    window.location.href = './html/settings.html';
  }

  /** SOS联系人 */
  function onSosContact() {
    window.location.href = './html/sos-contact.html';
  }

  /** 设备白名单 */
  function onWhiteList() {
    window.location.href = './html/white-list.html';
  }

  var ACTION_HANDLERS = {
    lightOn: onLightOn,
    lightOff: onLightOff,
    callLog: onCallLog,
    alarmLog: onAlarmLog,
    alarmClock: onAlarmClock,
    settings: onSettings,
    sosContact: onSosContact,
    whiteList: onWhiteList
  };

  function bindActions() {
    var items = document.querySelectorAll('[data-action]');

    Array.prototype.forEach.call(items, function (item) {
      var key = item.getAttribute('data-action');
      var handler = ACTION_HANDLERS[key];
      if (!handler) return;

      // 事件对象不能当作 controlParam 传入，这里显式无入参调用
      item.addEventListener('click', function () {
        handler();
      });

      item.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handler();
        }
      });
    });
  }

  /* ---------------- 运营位 ---------------- */
  function bindPromo() {
    var closeBtn = document.getElementById('silverBannerClose');
    var banner = document.getElementById('silverBanner');

    if (closeBtn && banner) {
      closeBtn.addEventListener('click', function () {
        banner.classList.add('is-hidden');
      });
    }
  }

  /* ---------------- 顶部导航 ---------------- */
  /** 页面级返回处理，返回 true 表示继续关闭页面 */
  function handleBack() {
    // TODO: 如存在未保存内容 / 二次确认弹窗，在此拦截并 return false
    return true;
  }

  function bindHeader() {
    document.getElementById('btnBack').addEventListener('click', function () {
      if (handleBack()) {
        window.appBridge.back();
      }
    });
  }

  /* ---------------- 调试输出 ---------------- */
  /** 在控制台打印入口链接传入的参数（联调完成后删除本段） */
  function logPageQuery() {
    var query = window.appBridge.getPageQuery() || {};

    console.log('[debug] 入口参数:', query);
    console.log('[debug] search:', window.location.search || '（空）');
    console.log('[debug] href:', window.location.href);

    if (!Object.keys(query).length) {
      console.warn('[debug] 未采集到任何参数');
    }
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    // 同步客户端导航栏标题
    window.appBridge.setTitle(PAGE_TITLE).catch(function () {});

    // 拦截系统返回键，交由页面统一处理
    window.appBridge
      .interceptBack(function () {
        if (handleBack()) {
          window.appBridge.close();
        }
      })
      .catch(function () {});

    window.appBridge
      .getInfo('appVersion')
      .then(function (appVersion) {
        console.log('[appBridge] appVersion:', appVersion);
      })
      .catch(function () {
        console.log('[appBridge] 当前非移动爱家 App 环境，已启用浏览器降级逻辑');
      });

    bindHeader();
    bindActions();
    bindPromo();
    logPageQuery();

    // 静态展示默认状态：在线 + 已开灯
    setDeviceState({ online: true, lightOn: true });

    renderRecords(document.getElementById('callList'), CALL_RECORDS);
    renderRecords(document.getElementById('alarmList'), ALARM_RECORDS);

    // 查询灯状态并同步展示
    loadLightStatus();
  }

  // 对外暴露页面能力，便于宿主 / 其他脚本动态切换设备状态
  window.devicePage = {
    /** 示例：window.devicePage.setDeviceState({ online: false, lightOn: false }) */
    setDeviceState: setDeviceState
  };

  document.addEventListener('DOMContentLoaded', init);
})();
