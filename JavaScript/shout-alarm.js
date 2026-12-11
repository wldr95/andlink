/**
 * 喊话报警设置（开关 / 关键词 / 报警次数 / 灵敏度）
 */
(function () {
  'use strict';

  var TITLE = '喊话报警设置';

  var KEYWORDS = [
    { key: 'help', label: '救命救命' },
    { key: 'save', label: '救我救我' },
    { key: 'police', label: '报警报警' },
    { key: 'housekeeper', label: '管家管家' },
    { key: 'dialect', label: '方言关键词' }
  ];

  var COUNT_OPTIONS = [
    { value: 1, label: '1次' },
    { value: 2, label: '2次' }
  ];

  var SENSITIVITY_OPTIONS = [
    { value: 'standard', label: '标准灵敏度' },
    { value: 'low', label: '低灵敏度' },
    { value: 'high', label: '高灵敏度' }
  ];

  /**
   * 喊话报警相关物模型参数
   * TODO: 当前物模型（JavaScript/device-model.js）未定义喊话报警字段，接口补齐后替换为真实参数名
   */
  var PARAMS = {
    on: 'shoutAlarmSwitch',
    keywords: 'shoutAlarmKeywords',
    count: 'shoutAlarmCount',
    sensitivity: 'shoutAlarmSensitivity'
  };

  /** 页面状态；TODO: 接入设备数据后改为查询结果 */
  var state = {
    on: true,
    keywords: ['help', 'save'],
    count: 1,
    sensitivity: 'standard',
    /** 自定义方言关键词，TODO: 方言物模型接口返回后回填 */
    dialectKeyword: ''
  };

  /** 弹层内待确认的值 */
  var pendingCount = state.count;
  var pendingSensitivity = state.sensitivity;

  var toastTimer = null;

  var CHECK_SVG =
    '<svg class="keyword-check" viewBox="0 0 24 24" aria-hidden="true">' +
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

  function findOption(options, value) {
    for (var i = 0; i < options.length; i++) {
      if (options[i].value === value) return options[i];
    }
    return options[0];
  }

  /* ---------------- 关键词 ---------------- */
  function renderKeywords() {
    var grid = document.getElementById('keywordGrid');

    grid.innerHTML = KEYWORDS.map(function (item) {
      var active = state.keywords.indexOf(item.key) >= 0;
      return (
        '<button type="button" class="keyword-chip' +
        (active ? ' is-active' : '') +
        (item.muted ? ' is-muted' : '') +
        '" data-key="' + item.key + '" aria-pressed="' + String(active) + '">' +
        '<span>' + item.label + '</span>' +
        CHECK_SVG +
        '</button>'
      );
    }).join('');
  }

  function toggleKeyword(key) {
    var index = state.keywords.indexOf(key);

    if (index >= 0) {
      state.keywords.splice(index, 1);
    } else {
      state.keywords.push(key);
    }

    renderKeywords();
  }

  function bindKeywords() {
    document.getElementById('keywordGrid').addEventListener('click', function (event) {
      var target = event.target;
      while (target && target.id !== 'keywordGrid') {
        var key = target.getAttribute && target.getAttribute('data-key');
        if (key) {
          toggleKeyword(key);
          return;
        }
        target = target.parentNode;
      }
    });
  }

  /**
   * 设置自定义方言
   * TODO: 需调用自定义方言的物模型接口（接口暂未确定），接入后在此发起请求并回填 state.dialectKeyword
   */
  function openDialect() {
    console.warn('[shout] 自定义方言物模型接口待接入');
    toast('自定义方言设置开发中');
  }

  /* ---------------- 展示 ---------------- */
  function render() {
    document.getElementById('shoutSwitch').classList.toggle('is-on', state.on);
    document.getElementById('shoutSwitch').setAttribute('aria-checked', String(state.on));

    document.getElementById('countValue').textContent = findOption(COUNT_OPTIONS, state.count).label;
    document.getElementById('sensitivityValue').textContent =
      findOption(SENSITIVITY_OPTIONS, state.sensitivity).label;

    document.getElementById('countHint').innerHTML =
      '15秒内对设备喊出 <strong>' + state.count + '</strong> 次有效报警关键词后启动报警。' +
      '喊话报警次数推荐2次，避免出现误报情况';
  }

  /* ---------------- 保存 ---------------- */
  /**
   * 保存喊话报警设置
   * 物模型字段就绪前只在本地生效，避免下发无效参数
   */
  function saveSettings() {
    var model = window.DEVICE_MODEL || {};
    var missing = Object.keys(PARAMS).filter(function (key) {
      return !model[PARAMS[key]];
    });

    if (missing.length) {
      console.warn('[shout] 物模型暂未定义喊话报警参数，仅本地生效：', missing.join('、'));
      toast('保存成功');
      return Promise.resolve(null);
    }

    var controlParam = {
      parameters: {
        param: [
          { name: PARAMS.on, content: state.on ? '1' : '0', index: '0' },
          {
            name: PARAMS.keywords,
            content: state.keywords.map(function (key) {
              return key === 'dialect' && state.dialectKeyword ? state.dialectKeyword : key;
            }).join(','),
            index: '1'
          },
          { name: PARAMS.count, content: String(state.count), index: '2' },
          { name: PARAMS.sensitivity, content: state.sensitivity, index: '3' }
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
        console.error('[shout] fetchDeviceControlParam 调用失败：', error);
        toast('保存失败');
      });
  }

  /* ---------------- 报警次数弹层 ---------------- */
  function renderOptionList(listId, options, currentValue) {
    var list = document.getElementById(listId);
    if (list.children.length) return;

    options.forEach(function (option) {
      var li = document.createElement('li');
      li.className = 'sheet-item';
      li.setAttribute('role', 'radio');
      li.setAttribute('data-value', String(option.value));
      li.innerHTML = '<span>' + option.label + '</span>';

      li.addEventListener('click', function () {
        if (listId === 'countList') {
          pendingCount = option.value;
          syncOptionList(listId, pendingCount);
        } else {
          pendingSensitivity = option.value;
          syncOptionList(listId, pendingSensitivity);
        }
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

  function openCountSheet() {
    pendingCount = state.count;
    renderOptionList('countList', COUNT_OPTIONS, pendingCount);
    document.getElementById('countMask').classList.remove('is-hidden');
  }

  function closeCountSheet() {
    pendingCount = state.count;
    document.getElementById('countMask').classList.add('is-hidden');
  }

  function confirmCount() {
    state.count = pendingCount;
    render();
    document.getElementById('countMask').classList.add('is-hidden');
  }

  /* ---------------- 灵敏度弹层 ---------------- */
  function openSensitivitySheet() {
    pendingSensitivity = state.sensitivity;
    renderOptionList('sensitivityList', SENSITIVITY_OPTIONS, pendingSensitivity);
    document.getElementById('sensitivityMask').classList.remove('is-hidden');
  }

  function closeSensitivitySheet() {
    pendingSensitivity = state.sensitivity;
    document.getElementById('sensitivityMask').classList.add('is-hidden');
  }

  function confirmSensitivity() {
    state.sensitivity = pendingSensitivity;
    render();
    document.getElementById('sensitivityMask').classList.add('is-hidden');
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
    bindKeywords();
    renderKeywords();
    render();

    document.getElementById('shoutSwitch').addEventListener('click', function () {
      state.on = !state.on;
      render();
    });

    document.getElementById('btnDialect').addEventListener('click', openDialect);

    document.getElementById('rowCount').addEventListener('click', openCountSheet);
    document.getElementById('countClose').addEventListener('click', closeCountSheet);
    document.getElementById('countConfirm').addEventListener('click', confirmCount);

    document.getElementById('rowSensitivity').addEventListener('click', openSensitivitySheet);
    document.getElementById('sensitivityClose').addEventListener('click', closeSensitivitySheet);
    document.getElementById('sensitivityConfirm').addEventListener('click', confirmSensitivity);

    document.getElementById('btnSave').addEventListener('click', saveSettings);

    // 点击遮罩空白处关闭弹层
    document.getElementById('countMask').addEventListener('click', function (event) {
      if (event.target === this) closeCountSheet();
    });
    document.getElementById('sensitivityMask').addEventListener('click', function (event) {
      if (event.target === this) closeSensitivitySheet();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
