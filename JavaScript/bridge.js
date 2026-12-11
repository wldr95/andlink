/**
 * 移动爱家 JSSDK（uniappBridge）封装
 *
 * JSSDK 由 CDN 的 UMD 产物注入全局，仅在实际运行于「移动爱家」App 内嵌
 * WebView 时可用；普通浏览器中会走降级逻辑，便于本地调试。
 */
(function (global) {
  'use strict';

  /**
   * 解析 JSSDK 实例。
   * CDN 上提供两个构建产物：uniappBridgeSource（ESM）与 uniappBridgeUmd（UMD）。
   * 页面通过 <script> 引入的是 UMD 产物，其全局名可能为 uniappBridgeUmd，
   * 也可能被库内部挂到 uniappBridge，这里统一兼容。
   */
  function resolveSdk() {
    var candidates = [global.uniappBridge, global.uniappBridgeUmd];
    for (var i = 0; i < candidates.length; i++) {
      var sdk = candidates[i];
      if (!sdk) continue;
      if (typeof sdk.fetchDeviceControlParam === 'function') return sdk;
      if (sdk.default && typeof sdk.default.fetchDeviceControlParam === 'function') {
        return sdk.default;
      }
    }
    return null;
  }

  function invoke(method, args) {
    var sdk = resolveSdk();
    if (!sdk || typeof sdk[method] !== 'function') {
      return Promise.reject(
        new Error('uniappBridge.' + method + ' 不可用（当前非移动爱家 App 环境）')
      );
    }
    return Promise.resolve(sdk[method].apply(sdk, args));
  }

  /**
   * 把相对地址转成绝对地址，原生 closeWebView 对绝对地址兼容性更好
   * @param {String} [url]
   * @returns {String|undefined}
   */
  function toAbsoluteUrl(url) {
    if (!url) return undefined;
    try {
      return new URL(url, global.location.href).href;
    } catch (e) {
      return url;
    }
  }

  /* ---------------- 页面入参采集 ---------------- */
  /** 平台要求透传的入参：deviceId / deviceTypeId */
  var PAGE_QUERY_KEYS = ['deviceId', 'deviceTypeId'];
  var PAGE_QUERY_CACHE_KEY = 'andlink.pageQuery';

  /**
   * 解析 query 字符串（可带前导 ?）
   * @param {String} search
   * @returns {Object}
   */
  function parseQuery(search) {
    var result = {};
    if (!search) return result;

    search.replace(/^\?/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      var index = pair.indexOf('=');
      var key = index < 0 ? pair : pair.slice(0, index);
      var value = index < 0 ? '' : pair.slice(index + 1);
      try {
        result[decodeURIComponent(key)] = decodeURIComponent(value);
      } catch (e) {
        result[key] = value;
      }
    });

    return result;
  }

  function serializeQuery(query) {
    return Object.keys(query)
      .map(function (key) {
        return encodeURIComponent(key) + '=' + encodeURIComponent(query[key]);
      })
      .join('&');
  }

  function readCachedQuery() {
    try {
      return parseQuery(global.sessionStorage.getItem(PAGE_QUERY_CACHE_KEY) || '');
    } catch (e) {
      return {};
    }
  }

  function writeCachedQuery(query) {
    try {
      global.sessionStorage.setItem(PAGE_QUERY_CACHE_KEY, serializeQuery(query));
    } catch (e) {
      // sessionStorage 不可用时仅保留内存值
    }
  }

  /**
   * 采集 URL 入参中的 deviceId / deviceTypeId
   * 子页面跳转不带 query 时用 sessionStorage 中已采集的值兜底
   * @returns {Object}
   */
  function collectPageQuery() {
    var incoming = parseQuery(global.location.search);
    var cached = readCachedQuery();
    var query = {};

    PAGE_QUERY_KEYS.forEach(function (key) {
      var value = incoming[key] || cached[key] || '';
      if (value) query[key] = value;
    });

    writeCachedQuery(query);
    return query;
  }

  /** 采集结果，后续调用接口 / 拼接链接时可直接读取 window.pageQuery */
  var pageQuery = collectPageQuery();
  global.pageQuery = pageQuery;

  if (!pageQuery.deviceId) {
    console.warn('[appBridge] 未采集到 deviceId，请确认入口链接携带 ?deviceId=xxx&deviceTypeId=xxx');
  }

  var appBridge = {
    /** JSSDK 是否已就绪 */
    isReady: function () {
      return !!resolveSdk();
    },

    /**
     * 获取平台信息，如 appVersion / phoneNumber / token
     * @see getInfo(key, [extParams])
     */
    getInfo: function (key) {
      return invoke('getInfo', [key]);
    },

    /** 配置客户端导航栏标题 */
    setTitle: function (title) {
      return invoke('setToolbarTitle', [title]);
    },

    /**
     * 拦截系统返回键；callback 传 null / false 表示取消拦截
     * @see interceptBackButtonEvent([callback])
     */
    interceptBack: function (callback) {
      return invoke('interceptBackButtonEvent', [callback]);
    },

    /**
     * 获取采集到的页面入参（deviceId / deviceTypeId）
     * @returns {{deviceId?: String, deviceTypeId?: String}}
     */
    getPageQuery: function () {
      return collectPageQuery();
    },

    /**
     * 给内部链接补上 deviceId / deviceTypeId，满足平台链接规范
     * @param {String} url 相对或绝对地址
     * @returns {String}
     */
    withPageQuery: function (url) {
      if (!url) return url;

      var query = collectPageQuery();
      var extra = PAGE_QUERY_KEYS.filter(function (key) {
        return query[key] && !new RegExp('[?&]' + key + '=').test(url);
      }).map(function (key) {
        return key + '=' + encodeURIComponent(query[key]);
      });

      if (!extra.length) return url;
      return url + (url.indexOf('?') > -1 ? '&' : '?') + extra.join('&');
    },

    /**
     * 获取设备控制参数；deviceId 由 SDK 自动从当前页 URL 的 query 中取，无需手动传
     * @see fetchDeviceControlParam(params)
     */
    fetchDeviceControlParam: function (params) {
      return invoke('fetchDeviceControlParam', [params || {}]);
    },

    /**
     * 获取设备当前参数（物模型上报值）；deviceId 同上由 SDK 自动取
     * @see fetchDeviceCurrentParam(params)
     */
    fetchDeviceCurrentParam: function (params) {
      return invoke('fetchDeviceCurrentParam', [params || {}]);
    },

    /**
     * 关闭当前 WebView，url 选填（传了则在关闭时打开该地址）
     * @see closeWebView([url])
     */
    close: function (url) {
      var sdk = resolveSdk();
      if (sdk && typeof sdk.closeWebView === 'function') {
        return Promise.resolve(sdk.closeWebView(url || undefined)).catch(function () {
          if (url) global.location.href = url;
        });
      }
      if (url) global.location.href = url;
      return Promise.resolve();
    },

    /**
     * 返回上一页
     * 1. 当前 WebView 内有历史记录（如 index.html 内跳转过来）时直接回退；
     * 2. 无历史记录（页面在独立 WebView 中打开）时关闭当前 WebView；
     * 3. 都不可用时退化为跳转到 fallbackUrl。
     * @param {String} [fallbackUrl] 兜底地址，如 '../index.html'
     */
    back: function (fallbackUrl) {
      if (global.history && global.history.length > 1) {
        global.history.back();
        return Promise.resolve();
      }
      return appBridge.close(toAbsoluteUrl(fallbackUrl));
    }
  };

  global.appBridge = appBridge;
})(window);
