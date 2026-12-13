(function () {
  var hasCEP = typeof window !== "undefined" && typeof window.__adobe_cep__ !== "undefined";

  function evalExtendScript(script, callback) {
    if (hasCEP) {
      window.__adobe_cep__.evalScript(script, function (res) {
        if (callback) callback(res);
      });
    } else if (callback) {
      callback(null);
    }
  }

  function encodePayloadForJSX(obj) {
    var json = JSON.stringify(obj);
    return JSON.stringify(json);
  }

  window.AppleFXBridge = {
    isAE: hasCEP,

    getContext: function (callback) {
      if (!hasCEP) {
        callback({
          inAE: false,
          connected: true,
          compName: "Main Comp",
          compWidth: 1920,
          compHeight: 1080,
          selectedLayers: 2,
          selectedTextLayers: 2,
          selectedKeys: 4
        });
        return;
      }
      evalExtendScript("AppleFX_getContext()", function (raw) {
        try {
          var parsed = JSON.parse(raw);
          parsed.inAE = true;
          callback(parsed);
        } catch (e) {
          callback({
            inAE: true,
            connected: true,
            compName: "No Active Comp",
            compWidth: 1920,
            compHeight: 1080,
            selectedLayers: 0,
            selectedTextLayers: 0,
            selectedKeys: 0
          });
        }
      });
    },

    applyPreset: function (payload, callback) {
      if (!hasCEP) {
        callback({
          ok: true,
          simulated: true,
          message: (payload.actionLabel || "Applied") + ' "' + payload.presetName + '" (Preview Mode)'
        });
        return;
      }
      var call = "AppleFX_apply(" + encodePayloadForJSX(payload) + ")";
      evalExtendScript(call, function (raw) {
        if (!raw || raw === "EvalScript error.") {
          callback({ ok: false, message: "After Effects EvalScript error. Check host/AppleFX.jsx." });
          return;
        }
        try {
          callback(JSON.parse(raw));
        } catch (e) {
          callback({ ok: true, message: String(raw) });
        }
      });
    }
  };
})();
