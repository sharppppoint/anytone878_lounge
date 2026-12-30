/*
 * Small, dependency-free APRS helpers for the Kitchen simulator.
 *
 * The real radio stores APRS coordinates in the usual degrees/minutes form
 * and accepts a digipeater path made from callsigns and SSIDs.  This module
 * deliberately keeps those conversions independent from the UI so the same
 * rules can be tested in Node and used by a browser preview.
 */
(function (root) {
  'use strict';

  var DEGREE = '\u00b0';
  var PRIME = '\u2032';
  var HEMISPHERES = { N: 1, E: 1, S: -1, W: -1 };

  function fail(message) {
    throw new Error(message);
  }

  function finiteNumber(value, message) {
    var n = Number(value);
    if (!Number.isFinite(n)) fail(message || '数值无效');
    return n;
  }

  function axisName(isLat) {
    return isLat ? '纬度' : '经度';
  }

  function limit(isLat) {
    return isLat ? 90 : 180;
  }

  function hemisphereFor(value, isLat) {
    if (Object.is(value, -0)) value = 0;
    if (isLat) return value < 0 ? 'S' : 'N';
    return value < 0 ? 'W' : 'E';
  }

  function checkRange(value, isLat) {
    var max = limit(isLat);
    if (!Number.isFinite(value) || value < -max || value > max) {
      fail(axisName(isLat) + '超出范围');
    }
    return value === 0 ? 0 : value;
  }

  function parseHemisphere(text, isLat) {
    var s = String(text == null ? '' : text).trim().toUpperCase();
    if (!s) fail(axisName(isLat) + '为空');

    var found = s.match(/[NSEW]/g) || [];
    if (found.length > 1) fail(axisName(isLat) + '方向重复');
    var hemi = found[0] || '';
    if (hemi && ((isLat && !/[NS]/.test(hemi)) || (!isLat && !/[EW]/.test(hemi)))) {
      fail(axisName(isLat) + '方向字母错误');
    }
    if (hemi && !s.startsWith(hemi) && !s.endsWith(hemi)) fail('方向必须在坐标开头或结尾');
    if (hemi) s = s.replace(hemi, '').trim();
    if (!s) fail(axisName(isLat) + '数值为空');
    return { body: s, hemi: hemi };
  }

  function applyHemisphere(value, hemi, isLat, hadExplicitSign) {
    if (!hemi) return checkRange(value, isLat);
    var sign = HEMISPHERES[hemi];
    if (hadExplicitSign && value !== 0 && Math.sign(value) !== sign) {
      fail(axisName(isLat) + '符号与方向冲突');
    }
    return checkRange(Math.abs(value) * sign, isLat);
  }

  function parseDegreesMinutes(body, hemi, isLat) {
    // Accept 39°54.26′, 39 54.26 and 39d54.26m.  Seconds are intentionally
    // excluded because the radio's APRS display is degrees plus decimal minutes.
    var s = body.replace(/[dD]/g, DEGREE).replace(/[mM]/g, PRIME).trim();
    var match = s.match(/^([+-]?\d{1,3})\s*(?:\u00b0|\s+)\s*(\d+(?:\.\d+)?)\s*(?:\u2032|['’])?$/);
    if (!match) return null;
    var degreeText = match[1];
    var degrees = Number(degreeText);
    var minutes = Number(match[2]);
    if (!Number.isFinite(degrees) || !Number.isFinite(minutes) || minutes >= 60) {
      fail(axisName(isLat) + '分值无效');
    }
    var hadSign = /^[+-]/.test(degreeText);
    var value = Math.abs(degrees) + minutes / 60;
    if (degreeText.startsWith('-')) value = -value;
    return applyHemisphere(value, hemi, isLat, hadSign);
  }

  function parseCompact(body, hemi, isLat) {
    // APRS compact coordinates are DDMM.mm or DDDMM.mm.  A hemisphere is
    // required to disambiguate them from ordinary decimal degrees.
    if (!hemi || !/^\d+$/.test(body.replace('.', '').trim())) return null;
    var digits = body.replace(/\s/g, '');
    var width = isLat ? 2 : 3;
    var match = digits.match(new RegExp('^(\\d{' + (width + 2) + '})\\.(\\d{1,6})$'));
    if (!match) return null;
    var degreePart = Number(match[1].slice(0, width));
    var minutePart = Number(match[1].slice(width) + '.' + match[2]);
    if (minutePart >= 60) fail(axisName(isLat) + '分值无效');
    var value = degreePart + minutePart / 60;
    return applyHemisphere(value, hemi, isLat, false);
  }

  function coord(input, isLat) {
    if (typeof isLat !== 'boolean') fail('必须指定纬度或经度');
    if (typeof input === 'number') return checkRange(finiteNumber(input, axisName(isLat) + '无效'), isLat);
    if (typeof input !== 'string') fail(axisName(isLat) + '格式无效');
    var parsed = parseHemisphere(input, isLat);
    var compact = parseCompact(parsed.body, parsed.hemi, isLat);
    if (compact !== null) return compact;
    var dm = parseDegreesMinutes(parsed.body, parsed.hemi, isLat);
    if (dm !== null) return dm;

    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(parsed.body)) {
      fail(axisName(isLat) + '格式无效');
    }
    var hadSign = /^[+-]/.test(parsed.body);
    var value = Number(parsed.body);
    if (!Number.isFinite(value)) fail(axisName(isLat) + '格式无效');
    return applyHemisphere(value, parsed.hemi, isLat, hadSign);
  }

  function roundedMinutes(value) {
    var absolute = Math.abs(value);
    var degrees = Math.floor(absolute + 1e-12);
    var minutes = (absolute - degrees) * 60;
    minutes = Math.round(minutes * 100) / 100;
    if (minutes >= 60) {
      degrees += 1;
      minutes = 0;
    }
    return { degrees: degrees, minutes: minutes };
  }

  function format(decimal, isLat) {
    var value = coord(decimal, isLat);
    var parts = roundedMinutes(value);
    return String(parts.degrees) + DEGREE + parts.minutes.toFixed(2).padStart(5, '0') + PRIME + hemisphereFor(value, isLat);
  }

  function aprs(decimal, isLat) {
    var value = coord(decimal, isLat);
    var parts = roundedMinutes(value);
    var degreeWidth = isLat ? 2 : 3;
    return String(parts.degrees).padStart(degreeWidth, '0') + parts.minutes.toFixed(2).padStart(5, '0') + hemisphereFor(value, isLat);
  }

  function call(raw) {
    if (typeof raw !== 'string') fail('呼号格式无效');
    var value = raw.trim().toUpperCase();
    if (!value || value.length > 9 || /[^A-Z0-9-]/.test(value)) fail('呼号格式无效');
    var match = value.match(/^([A-Z0-9]{1,6})(?:-([0-9]{1,2}))?$/);
    if (!match) fail('呼号格式无效');
    if (match[2] !== undefined && Number(match[2]) > 15) fail('SSID必须为0到15');
    return match[1] + (match[2] === undefined ? '' : '-' + String(Number(match[2])));
  }

  function path(raw) {
    if (raw == null || (typeof raw === 'string' && !raw.trim())) return '';
    if (typeof raw !== 'string') fail('路径格式无效');
    var pieces = raw.split(',').map(function (part) { return part.trim(); });
    if (pieces.length > 4) fail('路径最多四段');
    if (pieces.some(function (part) { return !part; })) fail('路径中存在空段');
    return pieces.map(function (part) {
      var normalized = call(part);
      var wide = normalized.match(/^WIDE([1-7])-(\d+)$/);
      if (wide) {
        var level = Number(wide[1]);
        var remaining = Number(wide[2]);
        if (remaining < 1 || remaining > level) {
          fail('WIDE路径编号无效');
        }
      } else if (/^WIDE/i.test(normalized)) {
        fail('WIDE路径编号无效');
      }
      return normalized;
    }).join(',');
  }

  function relative(lat1, lon1, lat2, lon2) {
    var aLat = coord(lat1, true) * Math.PI / 180;
    var aLon = coord(lon1, false) * Math.PI / 180;
    var bLat = coord(lat2, true) * Math.PI / 180;
    var bLon = coord(lon2, false) * Math.PI / 180;
    var dLat = bLat - aLat;
    var dLon = bLon - aLon;
    var sinLat = Math.sin(dLat / 2);
    var sinLon = Math.sin(dLon / 2);
    var h = sinLat * sinLat + Math.cos(aLat) * Math.cos(bLat) * sinLon * sinLon;
    var central = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
    var y = Math.sin(dLon) * Math.cos(bLat);
    var x = Math.cos(aLat) * Math.sin(bLat) - Math.sin(aLat) * Math.cos(bLat) * Math.cos(dLon);
    var bearing = Math.atan2(y, x) * 180 / Math.PI;
    if (bearing < 0) bearing += 360;
    return { km: central * 6371.0088, deg: bearing === 0 ? 0 : bearing };
  }

  var Pos = { coord: coord, format: format, aprs: aprs, path: path, call: call, relative: relative };
  root.Pos = Pos;
  if (typeof module !== 'undefined' && module.exports) module.exports = Pos;
}(typeof globalThis !== 'undefined' ? globalThis : this));
