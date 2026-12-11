/**
 * 来邦智能守护夜灯 T8-L 物模型配置
 * 接入方式：云网关
 */
window.DEVICE_MODEL = {
  // 远程灯光控制开：0-不触发，1-触发开灯
  remoteLightOn: {
    name: 'remoteLightOn',
    label: '远程灯光控制开',
    dataType: 'bool',
    values: { 0: '不触发', 1: '触发开灯' }
  },
  // 远程灯光控制关：0-不触发，1-触发关灯
  remoteLightOff: {
    name: 'remoteLightOff',
    label: '远程灯光控制关',
    dataType: 'bool',
    values: { 0: '不触发', 1: '触发关灯' }
  },
  // 灯光状态：0-灯灭，1-灯亮
  lightStatus: {
    name: 'lightStatus',
    label: '灯光状态',
    dataType: 'bool',
    values: { 0: '灯灭', 1: '灯亮' }
  },
  // 灯光亮度：1-100，步长 1，无单位
  lightBrightness: {
    name: 'lightBrightness',
    label: '灯光亮度',
    dataType: 'int32',
    min: 1,
    max: 100,
    step: 1,
    unit: ''
  }
};

/**
 * 进入页面需要查询并展示的设备状态参数
 * 数组顺序即查询入参中的 index
 */
window.STATUS_QUERY_PARAMS = ['lightStatus'];

/**
 * 页面操作项（data-action）对应的管控命令参数
 * 每项为 { name, content, index? }，name 必须存在于 DEVICE_MODEL
 * 暂未配置物模型的操作项用空数组占位
 */
window.ACTION_MODEL = {
  lightOn: [{ name: 'remoteLightOn', content: '1' }],
  lightOff: [{ name: 'remoteLightOff', content: '1' }],
  // 亮度由亮度调节页按选择值下发（见 JavaScript/brightness.js）
  brightness: [],

  alarmLog: [],
  alarmClock: [],
  loopCall: [],
  shoutAlarm: [],
  dialectAlarm: [],
  dialectCommand: []
};
