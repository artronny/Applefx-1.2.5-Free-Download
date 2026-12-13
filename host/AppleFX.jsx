/*
 * AppleFX Host Engine for Adobe After Effects (Pure ES3 ExtendScript)
 * Supports all 7 categories and all 73 presets.
 * Compatible with AE CC 2019 - 2026+ (JavaScript & Legacy ExtendScript expression engines).
 */

/* ---------- Pure ES3 JSON Utilities ---------- */
function AppleFX_escapeStr(s) {
    return String(s)
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')
        .replace(/\r/g, "\\r")
        .replace(/\n/g, "\\n")
        .replace(/\t/g, "\\t");
}

function AppleFX_isArray(v) {
    return v !== null && typeof v === "object" && Object.prototype.toString.call(v) === "[object Array]";
}

function AppleFX_toJSON(val) {
    if (val === null || typeof val === "undefined") return "null";
    var t = typeof val;
    if (t === "number") return isFinite(val) ? String(val) : "null";
    if (t === "boolean") return val ? "true" : "false";
    if (t === "string") return '"' + AppleFX_escapeStr(val) + '"';
    if (AppleFX_isArray(val)) {
        var arrOut = [];
        for (var i = 0; i < val.length; i++) {
            arrOut.push(AppleFX_toJSON(val[i]));
        }
        return "[" + arrOut.join(",") + "]";
    }
    if (t === "object") {
        var objOut = [];
        for (var k in val) {
            if (val.hasOwnProperty(k)) {
                objOut.push('"' + AppleFX_escapeStr(k) + '":' + AppleFX_toJSON(val[k]));
            }
        }
        return "{" + objOut.join(",") + "}";
    }
    return '""';
}

function AppleFX_parseJSON(str) {
    if (typeof JSON !== "undefined" && JSON.parse) {
        return JSON.parse(str);
    }
    // Safe ES3 fallback inside trusted CEP bridge
    return eval("(" + str + ")");
}

/* ---------- Helpers ---------- */
function AppleFX_getActiveComp() {
    if (!app || !app.project) return null;
    var item = app.project.activeItem;
    if (item && (item instanceof CompItem)) return item;
    return null;
}

function AppleFX_isTextLayer(layer) {
    if (!layer) return false;
    if (typeof TextLayer !== "undefined" && (layer instanceof TextLayer)) return true;
    try {
        return layer.property("ADBE Text Properties") !== null;
    } catch (e) {
        return false;
    }
}

function AppleFX_hexToRgb01(hex) {
    var clean = String(hex || "#5ac8fa").replace("#", "");
    if (clean.length !== 6) return [0.35, 0.78, 0.98];
    var num = parseInt(clean, 16);
    if (isNaN(num)) return [0.35, 0.78, 0.98];
    return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function AppleFX_matchDimValue(prop, vec) {
    var cur;
    try {
        cur = prop.value;
    } catch (e) {
        return vec;
    }
    if (AppleFX_isArray(cur)) {
        var out = [];
        for (var i = 0; i < cur.length; i++) {
            out.push(i < vec.length ? vec[i] : (cur.length === 4 && i === 3 ? 1 : 0));
        }
        return out;
    }
    return AppleFX_isArray(vec) ? vec[0] : vec;
}

function AppleFX_buildEaseArray(prop, speed, influence) {
    var clampedInf = Math.max(0.1, Math.min(100, Number(influence) || 33.33));
    var spd = isFinite(speed) ? Number(speed) : 0;
    var ease = new KeyframeEase(spd, clampedInf);
    var pvt = prop.propertyValueType;
    if (typeof PropertyValueType !== "undefined") {
        if (pvt === PropertyValueType.TwoD) return [ease, ease];
        if (pvt === PropertyValueType.ThreeD) return [ease, ease, ease];
    }
    return [ease];
}

function AppleFX_applyCubicBezierToPropKeys(prop, keyIndices, bez) {
    if (!prop || !keyIndices || keyIndices.length === 0) return 0;
    if (prop.isInterpolationTypeValid && !prop.isInterpolationTypeValid(KeyframeInterpolationType.BEZIER)) {
        return 0;
    }
    var x1 = Number(bez[0]);
    var x2 = Number(bez[2]);
    if (isNaN(x1)) x1 = 0.4;
    if (isNaN(x2)) x2 = 0.2;

    var outInf = Math.max(0.1, Math.min(100, x1 * 100));
    var inInf = Math.max(0.1, Math.min(100, (1 - x2) * 100));

    var outEase = AppleFX_buildEaseArray(prop, 0, outInf);
    var inEase = AppleFX_buildEaseArray(prop, 0, inInf);
    var count = 0;

    for (var i = 0; i < keyIndices.length; i++) {
        var k = keyIndices[i];
        try {
            prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
            prop.setTemporalEaseAtKey(k, inEase, outEase);
            count++;
        } catch (e) {}
    }
    return count;
}

function AppleFX_applyEaseAllKeys(prop, x1, x2) {
    if (!prop || !prop.numKeys || prop.numKeys < 2) return;
    var keys = [];
    for (var k = 1; k <= prop.numKeys; k++) keys.push(k);
    AppleFX_applyCubicBezierToPropKeys(prop, keys, [x1, 0, x2, 1]);
}

function AppleFX_safeAddEffect(layer, matchName) {
    if (!layer) return null;
    try {
        var fx = layer.property("ADBE Effect Parade");
        if (!fx) return null;
        if (fx.canAddProperty && !fx.canAddProperty(matchName)) return null;
        return fx.addProperty(matchName);
    } catch (e) {
        return null;
    }
}

function AppleFX_addSlider(layer, name, val) {
    var eff = AppleFX_safeAddEffect(layer, "ADBE Slider Control");
    if (!eff) return null;
    eff.name = name;
    try {
        eff.property("ADBE Slider Control-0001").setValue(val);
    } catch (e) {
        try { eff.property(1).setValue(val); } catch (e2) {}
    }
    return eff;
}

/* ---------- Live Context Query for UI Footer ---------- */
function AppleFX_getContext() {
    var comp = AppleFX_getActiveComp();
    if (!comp) {
        return AppleFX_toJSON({
            connected: true,
            hasComp: false,
            compName: "No Active Comp",
            compWidth: 1920,
            compHeight: 1080,
            selectedLayers: 0,
            selectedTextLayers: 0,
            selectedKeys: 0
        });
    }

    var sel = comp.selectedLayers || [];
    var textCount = 0;
    var keyCount = 0;

    for (var i = 0; i < sel.length; i++) {
        if (AppleFX_isTextLayer(sel[i])) textCount++;
        var sProps = sel[i].selectedProperties || [];
        for (var j = 0; j < sProps.length; j++) {
            if (sProps[j].selectedKeys && sProps[j].selectedKeys.length) {
                keyCount += sProps[j].selectedKeys.length;
            }
        }
    }

    return AppleFX_toJSON({
        connected: true,
        hasComp: true,
        compName: comp.name,
        compWidth: comp.width,
        compHeight: comp.height,
        selectedLayers: sel.length,
        selectedTextLayers: textCount,
        selectedKeys: keyCount
    });
}

/* ---------- 1. EASING (9 Presets + Custom Curve) ---------- */
function AppleFX_runEasing(comp, presetId, params) {
    var bez = (params && params.easingP) ? params.easingP : [0.4, 0, 0.2, 1];
    var selLayers = comp.selectedLayers || [];
    if (selLayers.length === 0) {
        return { ok: false, message: "Select a layer with keyframes first." };
    }

    var totalKeys = 0;
    var isSpring = (presetId === "spring-soft" || presetId === "spring-bouncy");

    for (var i = 0; i < selLayers.length; i++) {
        var props = selLayers[i].selectedProperties || [];
        for (var j = 0; j < props.length; j++) {
            var p = props[j];
            if (p.selectedKeys && p.selectedKeys.length > 0) {
                totalKeys += AppleFX_applyCubicBezierToPropKeys(p, p.selectedKeys, bez);
                if (isSpring && p.canSetExpression) {
                    var damp = (presetId === "spring-bouncy") ? 5 : 9;
                    var freq = 3.0;
                    p.expression =
                        "var freq = " + freq + ";\n" +
                        "var decay = " + damp + ";\n" +
                        "var n = 0;\n" +
                        "if (numKeys > 0) {\n" +
                        "  n = nearestKey(time).index;\n" +
                        "  if (key(n).time > time) n--;\n" +
                        "}\n" +
                        "if (n > 0) {\n" +
                        "  var t = time - key(n).time;\n" +
                        "  var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);\n" +
                        "  value + v * (Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t) / (freq * 2 * Math.PI));\n" +
                        "} else { value; }";
                }
            }
        }
    }

    if (totalKeys === 0) {
        return { ok: false, message: "Select at least 1 keyframe in the timeline." };
    }
    return { ok: true, message: "Applied ease to " + totalKeys + " keyframe(s)." };
}

/* ---------- 2. TEXT (24 Presets) ---------- */
function AppleFX_runText(comp, presetId, presetName, params) {
    var sel = comp.selectedLayers || [];
    var textLayers = [];
    for (var i = 0; i < sel.length; i++) {
        if (AppleFX_isTextLayer(sel[i])) textLayers.push(sel[i]);
    }

    // Convenience: if no text layer selected, create a sample "AppleFX" TextLayer
    if (textLayers.length === 0) {
        if (comp.layers && comp.layers.addText) {
            var created = comp.layers.addText("AppleFX");
            created.name = "AppleFX";
            textLayers.push(created);
        } else {
            return { ok: false, message: "Select at least 1 text layer." };
        }
    }

    var dir = (params && params.direction === "out") ? "out" : "in";
    var dur = Math.max(0.15, Number(params && params.duration) || 0.8);
    var blurPx = Math.max(0, Number(params && params.blur) || 12);
    var scaleStart = Number(params && params.scaleStart);
    if (isNaN(scaleStart)) scaleStart = 60;

    for (var tIdx = 0; tIdx < textLayers.length; tIdx++) {
        var layer = textLayers[tIdx];
        var t0 = comp.time;
        var t1 = t0 + dur;

        // Special 1: Number Counter
        if (presetId === "number-counter") {
            var sliderEff = AppleFX_addSlider(layer, "AppleFX Counter", 0);
            if (sliderEff) {
                var sProp = sliderEff.property(1);
                sProp.setValueAtTime(t0, dir === "out" ? 2400 : 0);
                sProp.setValueAtTime(t1, dir === "out" ? 0 : 2400);
                AppleFX_applyEaseAllKeys(sProp, 0.2, 0.0);
                var srcTxt = layer.property("ADBE Text Properties").property("ADBE Text Document");
                if (srcTxt && srcTxt.canSetExpression) {
                    srcTxt.expression =
                        'var v = Math.round(effect("AppleFX Counter")(1));\n' +
                        'String(v).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");';
                }
            }
            continue;
        }

        // Special 2: Scramble
        if (presetId === "scramble") {
            var scrEff = AppleFX_addSlider(layer, "AppleFX Scramble %", 0);
            if (scrEff) {
                var scProp = scrEff.property(1);
                scProp.setValueAtTime(t0, dir === "out" ? 100 : 0);
                scProp.setValueAtTime(t1, dir === "out" ? 0 : 100);
                AppleFX_applyEaseAllKeys(scProp, 0.25, 0.1);
                var docProp = layer.property("ADBE Text Properties").property("ADBE Text Document");
                if (docProp && docProp.canSetExpression) {
                    docProp.expression =
                        'var pct = Math.max(0, Math.min(100, effect("AppleFX Scramble %")(1))) / 100;\n' +
                        'var orig = value.text;\n' +
                        'var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@%";\n' +
                        'seedRandom(Math.floor(time * 24), true);\n' +
                        'var keep = Math.floor(orig.length * pct);\n' +
                        'var out = "";\n' +
                        'for (var i = 0; i < orig.length; i++) {\n' +
                        '  if (orig.charAt(i) === " " || i < keep) out += orig.charAt(i);\n' +
                        '  else out += chars.charAt(Math.floor(random(chars.length)));\n' +
                        '}\n' +
                        'out;';
                }
            }
            continue;
        }

        // Ambient Loops (6 presets)
        var xform = layer.property("ADBE Transform Group");
        if (presetId === "drift" && xform) {
            xform.property("ADBE Position").expression = "wiggle(0.45, 16);";
            continue;
        }
        if (presetId === "hover" && xform) {
            xform.property("ADBE Position").expression = "value + [0, Math.sin(time * Math.PI * 1.5) * 12];";
            continue;
        }
        if (presetId === "breathe" && xform) {
            xform.property("ADBE Scale").expression =
                "var s = Math.sin(time * Math.PI * 1.4) * 7;\n" +
                "value.length === 3 ? [value[0]+s, value[1]+s, value[2]] : [value[0]+s, value[1]+s];";
            continue;
        }
        if (presetId === "sway" && xform) {
            var rotProp = xform.property("ADBE Rotate Z") || xform.property("ADBE Orientation");
            if (rotProp && rotProp.canSetExpression) {
                rotProp.expression = "value + Math.sin(time * Math.PI * 1.3) * 5;";
            }
            continue;
        }

        var textProps = layer.property("ADBE Text Properties");
        var animators = textProps ? textProps.property("ADBE Text Animators") : null;
        if (!animators) continue;

        var anim = animators.addProperty("ADBE Text Animator");
        anim.name = "AppleFX · " + presetName;
        var aProps = anim.property("ADBE Text Animator Properties");
        var aSels = anim.property("ADBE Text Selectors");

        if (presetId === "wiggle-letters") {
            var wPos = aProps.addProperty("ADBE Text Position 3D");
            wPos.setValue(AppleFX_matchDimValue(wPos, [4, 6, 0]));
            var wRot = aProps.addProperty("ADBE Text Rotation");
            wRot.setValue(6);
            var wigSel = aSels.addProperty("ADBE Text Wiggly Selector");
            if (wigSel) {
                try { wigSel.property("ADBE Text Wiggles/Second").setValue(4.5); } catch (e) {}
            }
            continue;
        }

        if (presetId === "wave") {
            var wavePos = aProps.addProperty("ADBE Text Position 3D");
            wavePos.setValue(AppleFX_matchDimValue(wavePos, [0, -18, 0]));
            var expSel = aSels.addProperty("ADBE Text Expressible Selector");
            if (expSel) {
                try {
                    expSel.property("ADBE Text Expressible Amount").expression =
                        "Math.sin(time * 4 - textIndex * 0.55) * 100;";
                } catch (e) {}
            }
            continue;
        }

        // Standard Animate In / Out Text Animator (16 remaining presets)
        var opP = aProps.addProperty("ADBE Text Opacity");
        opP.setValue(0);

        var isWordBased = (
            presetId === "slide-up" ||
            presetId === "word-stagger" ||
            presetId === "word-bounce"
        );

        if (
            presetId === "hero-reveal" || presetId === "scale-bounce" || presetId === "color-scale" ||
            presetId === "letter-stagger" || presetId === "word-bounce" || presetId === "burst" ||
            presetId === "iris" || presetId === "elastic-in" || presetId === "word-stagger"
        ) {
            var scP = aProps.addProperty("ADBE Text Scale 3D");
            var scVal = (presetId === "color-scale") ? 160 : (presetId === "iris" ? 115 : scaleStart);
            scP.setValue(AppleFX_matchDimValue(scP, [scVal, scVal, 100]));
        }

        if (
            presetId === "slide-up" || presetId === "slide" || presetId === "skew-color" ||
            presetId === "word-stagger" || presetId === "letter-stagger" || presetId === "burst" ||
            presetId === "bounce-up" || presetId === "soft-bounce"
        ) {
            var posP = aProps.addProperty("ADBE Text Position 3D");
            var dx = (presetId === "slide") ? -60 : 0;
            var dy = (presetId === "slide") ? 0 : 45;
            posP.setValue(AppleFX_matchDimValue(posP, [dx, dy, 0]));
        }

        if (presetId === "bounce-rotate") {
            var rP = aProps.addProperty("ADBE Text Rotation");
            rP.setValue(-35);
        }

        if (presetId === "skew-color") {
            var skP = aProps.addProperty("ADBE Text Skew");
            skP.setValue(18);
        }

        if (presetId === "color-scale" || presetId === "skew-color") {
            var colP = aProps.addProperty("ADBE Text Fill Color");
            colP.setValue(AppleFX_matchDimValue(colP, [0.04, 0.52, 1.0, 1.0]));
        }

        if (
            presetId !== "typewriter" && presetId !== "slide-up" &&
            presetId !== "slide" && presetId !== "elastic-in" && blurPx > 0
        ) {
            var blP = aProps.addProperty("ADBE Text Blur");
            blP.setValue(AppleFX_matchDimValue(blP, [blurPx, blurPx]));
        }

        var selR = aSels.addProperty("ADBE Text Selector");
        var startP = selR.property("ADBE Text Percent Start");
        var endP = selR.property("ADBE Text Percent End");
        var adv = selR.property("ADBE Text Range Advanced");

        if (adv) {
            try {
                // Based On: 1 = Characters, 3 = Words
                adv.property("ADBE Text Range Type2").setValue(isWordBased ? 3 : 1);
                if (presetId === "typewriter") {
                    adv.property("ADBE Text Selector Smoothness").setValue(0);
                } else {
                    // Ramp Up shape (2) for smooth cascading reveal
                    adv.property("ADBE Text Range Shape").setValue(2);
                    adv.property("ADBE Text Levels Max Ease").setValue(50);
                    adv.property("ADBE Text Levels Min Ease").setValue(-50);
                }
            } catch (e) {}
        }

        if (presetId === "typewriter") {
            if (dir === "in") {
                startP.setValueAtTime(t0, 0);
                startP.setValueAtTime(t1, 100);
            } else {
                endP.setValueAtTime(t0, 0);
                endP.setValueAtTime(t1, 100);
            }
        } else {
            var offP = selR.property("ADBE Text Percent Offset");
            if (dir === "in") {
                offP.setValueAtTime(t0, -100);
                offP.setValueAtTime(t1, 100);
            } else {
                offP.setValueAtTime(t0, 100);
                offP.setValueAtTime(t1, -100);
            }
            AppleFX_applyEaseAllKeys(offP, 0.25, 0.1);
        }
    }

    return { ok: true, message: 'Applied "' + presetName + '" to ' + textLayers.length + " text layer(s)." };
}

/* ---------- 3. TRANSITIONS (12 Presets) ---------- */
function AppleFX_runTransitions(comp, presetId, presetName, params) {
    var layers = comp.selectedLayers || [];
    if (layers.length === 0) {
        return { ok: false, message: "Select at least 1 layer for transition." };
    }

    var dur = Math.max(0.15, Number(params && params.duration) || 0.6);
    var isStagger = (
        presetId === "rise" || presetId === "drop" || presetId === "pop" ||
        presetId === "slide-trans" || presetId === "fade-trans"
    );
    var staggerStep = isStagger ? Math.min(0.12, dur * 0.25) : 0;

    if (presetId === "carousel") {
        var total = layers.length;
        for (var c = 0; c < total; c++) {
            var xfC = layers[c].property("ADBE Transform Group");
            if (!xfC) continue;
            var idxOffset = ((c / Math.max(1, total)) * Math.PI * 2).toFixed(4);
            xfC.property("ADBE Position").expression =
                "var rX = thisComp.width * 0.28;\n" +
                "var rY = thisComp.height * 0.08;\n" +
                "var a = time * (Math.PI * 2 / " + (dur * 4).toFixed(2) + ") + " + idxOffset + ";\n" +
                "[thisComp.width/2 + Math.cos(a)*rX, thisComp.height/2 + Math.sin(a)*rY];";
            xfC.property("ADBE Scale").expression =
                "var a = time * (Math.PI * 2 / " + (dur * 4).toFixed(2) + ") + " + idxOffset + ";\n" +
                "var s = 75 + (Math.sin(a) + 1) * 20;\n" +
                "value.length === 3 ? [s, s, 100] : [s, s];";
        }
        return { ok: true, message: "Applied Carousel loop to " + total + " layer(s)." };
    }

    for (var i = 0; i < layers.length; i++) {
        var lyr = layers[i];
        var xf = lyr.property("ADBE Transform Group");
        if (!xf) continue;

        var t0 = comp.time + i * staggerStep;
        var t1 = t0 + dur;
        var op = xf.property("ADBE Opacity");
        var sc = xf.property("ADBE Scale");
        var pos = xf.property("ADBE Position");
        var rot = xf.property("ADBE Rotate Z");

        op.setValueAtTime(t0, 0);
        op.setValueAtTime(t1, 100);
        AppleFX_applyEaseAllKeys(op, 0.22, 0.1);

        if (presetId === "pop-in" || presetId === "pop") {
            var curS = sc.value;
            sc.setValueAtTime(t0, AppleFX_matchDimValue(sc, [0, 0, 100]));
            sc.setValueAtTime(t0 + dur * 0.68, AppleFX_matchDimValue(sc, [curS[0] * 1.08, curS[1] * 1.08, 100]));
            sc.setValueAtTime(t1, curS);
            AppleFX_applyEaseAllKeys(sc, 0.22, 0.1);
        } else if (presetId === "zoom") {
            var zCur = sc.value;
            sc.setValueAtTime(t0, AppleFX_matchDimValue(sc, [zCur[0] * 1.8, zCur[1] * 1.8, 100]));
            sc.setValueAtTime(t1, zCur);
            AppleFX_applyEaseAllKeys(sc, 0.2, 0.05);
        } else if (presetId === "whip-pan" || presetId === "slide-trans") {
            var pCur = pos.value;
            pos.setValueAtTime(t0, AppleFX_matchDimValue(pos, [pCur[0] - 260, pCur[1], 0]));
            pos.setValueAtTime(t1, pCur);
            AppleFX_applyEaseAllKeys(pos, 0.18, 0.05);
            lyr.motionBlur = true;
            comp.motionBlur = true;
        } else if (presetId === "spin-in") {
            var spCur = sc.value;
            sc.setValueAtTime(t0, AppleFX_matchDimValue(sc, [spCur[0] * 0.4, spCur[1] * 0.4, 100]));
            sc.setValueAtTime(t1, spCur);
            AppleFX_applyEaseAllKeys(sc, 0.22, 0.1);
            if (rot) {
                var rCur = rot.value;
                rot.setValueAtTime(t0, rCur - 180);
                rot.setValueAtTime(t0 + dur * 0.68, rCur + 14);
                rot.setValueAtTime(t1, rCur);
                AppleFX_applyEaseAllKeys(rot, 0.22, 0.1);
            }
        } else if (presetId === "blur-trans" || presetId === "fade-trans") {
            if (presetId === "blur-trans") {
                var gb = AppleFX_safeAddEffect(lyr, "ADBE Gaussian Blur 2");
                if (gb) {
                    var bP = gb.property(1);
                    bP.setValueAtTime(t0, 45);
                    bP.setValueAtTime(t1, 0);
                    AppleFX_applyEaseAllKeys(bP, 0.22, 0.1);
                }
            }
        } else if (presetId === "iris-trans") {
            var rad = AppleFX_safeAddEffect(lyr, "ADBE IRIS_WIPE") || AppleFX_safeAddEffect(lyr, "ADBE Radial Wipe");
            if (rad) {
                var rwP = rad.property(1);
                rwP.setValueAtTime(t0, 100);
                rwP.setValueAtTime(t1, 0);
                AppleFX_applyEaseAllKeys(rwP, 0.25, 0.1);
            }
        } else if (presetId === "rise") {
            var rsCur = pos.value;
            pos.setValueAtTime(t0, AppleFX_matchDimValue(pos, [rsCur[0], rsCur[1] + 120, 0]));
            pos.setValueAtTime(t0 + dur * 0.68, AppleFX_matchDimValue(pos, [rsCur[0], rsCur[1] - 10, 0]));
            pos.setValueAtTime(t1, rsCur);
            AppleFX_applyEaseAllKeys(pos, 0.22, 0.1);
        } else if (presetId === "drop") {
            var drCur = pos.value;
            pos.setValueAtTime(t0, AppleFX_matchDimValue(pos, [drCur[0], drCur[1] - 220, 0]));
            pos.setValueAtTime(t0 + dur * 0.5, drCur);
            pos.setValueAtTime(t0 + dur * 0.65, AppleFX_matchDimValue(pos, [drCur[0], drCur[1] - 28, 0]));
            pos.setValueAtTime(t1, drCur);
            AppleFX_applyEaseAllKeys(pos, 0.22, 0.1);
        }
    }

    return { ok: true, message: 'Applied "' + presetName + '" to ' + layers.length + " layer(s)." };
}

/* ---------- 4. GLASS (3 Presets) ---------- */
function AppleFX_runGlass(comp, presetId, presetName, params) {
    var w = Number(params && params.width) || 790;
    var h = Number(params && params.height) || 390;
    var rad = Number(params && params.radius);
    if (isNaN(rad)) rad = 150;
    var strength = Number(params && params.strength);
    if (isNaN(strength)) strength = 50;
    var frostBlur = Number(params && params.frostBlur);
    if (isNaN(frostBlur)) frostBlur = 28;
    var glow = Number(params && params.glow);
    if (isNaN(glow)) glow = 55;
    var rgb = AppleFX_hexToRgb01(params && params.glowColor);

    var targetLayer = null;
    if (presetId === "glass-object" && comp.selectedLayers && comp.selectedLayers.length > 0) {
        targetLayer = comp.selectedLayers[0];
    } else if (comp.layers && comp.layers.addShape) {
        targetLayer = comp.layers.addShape();
        targetLayer.name = "AppleFX · " + presetName;
        targetLayer.adjustmentLayer = true;

        var contents = targetLayer.property("ADBE Root Vectors Group");
        if (contents) {
            var grp = contents.addProperty("ADBE Vector Group");
            grp.name = "Glass Card";
            var vecs = grp.property("ADBE Vectors Group");
            var rect = vecs.addProperty("ADBE Vector Shape - Rect");
            rect.property("ADBE Vector Rect Size").setValue([w, h]);
            rect.property("ADBE Vector Rect Roundness").setValue(rad);

            var fill = vecs.addProperty("ADBE Vector Graphic - Fill");
            fill.property("ADBE Vector Fill Color").setValue(presetId === "colored-glass" ? rgb : [1, 1, 1]);
            fill.property("ADBE Vector Fill Opacity").setValue(Math.max(15, strength));

            var stroke = vecs.addProperty("ADBE Vector Graphic - Stroke");
            stroke.property("ADBE Vector Stroke Color").setValue([1, 1, 1]);
            stroke.property("ADBE Vector Stroke Width").setValue(1.5);
            stroke.property("ADBE Vector Stroke Opacity").setValue(55);
        }
    }

    if (!targetLayer) {
        return { ok: false, message: "Could not create Glass layer in active composition." };
    }

    var gb = AppleFX_safeAddEffect(targetLayer, "ADBE Gaussian Blur 2");
    if (gb) {
        try { gb.property(1).setValue(frostBlur); } catch (e) {}
        try { gb.property(3).setValue(1); } catch (e2) {} // Repeat Edge Pixels
    }

    var ds = AppleFX_safeAddEffect(targetLayer, "ADBE Drop Shadow");
    if (ds) {
        try { ds.property(1).setValue(rgb); } catch (e3) {}
        try { ds.property(2).setValue(Math.round((glow / 100) * 255)); } catch (e4) {}
        try { ds.property(4).setValue(Math.max(12, Number(params && params.glassHeight) || 21)); } catch (e5) {}
        try { ds.property(5).setValue(Math.max(20, glow)); } catch (e6) {}
    }

    return { ok: true, message: 'Inserted "' + presetName + '" (' + w + "x" + h + ")." };
}

/* ---------- 5. STYLES (9 Presets) ---------- */
function AppleFX_runStyles(comp, presetId, presetName, params) {
    var layers = comp.selectedLayers || [];
    if (layers.length === 0) {
        return { ok: false, message: "Select at least 1 layer to style." };
    }

    var dist = Number(params && params.distance);
    if (isNaN(dist)) dist = 12;
    var soft = Number(params && params.softness);
    if (isNaN(soft)) soft = 35;
    var op = Number(params && params.opacity);
    if (isNaN(op)) op = 30;

    for (var i = 0; i < layers.length; i++) {
        var lyr = layers[i];
        if (presetId === "soft-shadow" || presetId === "inner-highlight" || presetId === "hairline") {
            var ds = AppleFX_safeAddEffect(lyr, "ADBE Drop Shadow");
            if (ds) {
                try { ds.property(1).setValue(presetId === "inner-highlight" ? [1, 1, 1] : [0, 0, 0]); } catch (e) {}
                try { ds.property(2).setValue(Math.round((op / 100) * 255)); } catch (e2) {}
                try { ds.property(4).setValue(presetId === "hairline" ? 1 : dist); } catch (e3) {}
                try { ds.property(5).setValue(presetId === "hairline" ? 2 : soft); } catch (e4) {}
            }
        } else if (presetId === "glow" || presetId === "anamorphic-streak") {
            var gl = AppleFX_safeAddEffect(lyr, "ADBE Glo2");
            if (gl) {
                try { gl.property(2).setValue(Math.max(10, soft)); } catch (e5) {}
                try { gl.property(3).setValue(Math.max(0.5, op / 25)); } catch (e6) {}
            }
        } else if (presetId === "light-sweep") {
            var sw = AppleFX_safeAddEffect(lyr, "CC Light Sweep") || AppleFX_safeAddEffect(lyr, "ADBE Glo2");
            if (sw && sw.matchName === "CC Light Sweep") {
                try {
                    var cProp = sw.property(1);
                    cProp.setValueAtTime(comp.time, [0, comp.height / 2]);
                    cProp.setValueAtTime(comp.time + 1.2, [comp.width, comp.height / 2]);
                } catch (e7) {}
            }
        } else if (presetId === "chrome" || presetId === "liquid-color") {
            var ramp = AppleFX_safeAddEffect(lyr, "ADBE Ramp");
            if (ramp) {
                try {
                    ramp.property(2).setValue(presetId === "chrome" ? [0.96, 0.96, 0.98] : [0.35, 0.78, 0.98]);
                    ramp.property(4).setValue(presetId === "chrome" ? [0.58, 0.58, 0.63] : [0.68, 0.32, 0.87]);
                } catch (e8) {}
            }
        } else if (presetId === "display" && AppleFX_isTextLayer(lyr)) {
            try {
                var tdProp = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                var td = tdProp.value;
                td.tracking = -20;
                tdProp.setValue(td);
            } catch (e9) {}
        }
    }

    return { ok: true, message: 'Applied "' + presetName + '" style to ' + layers.length + " layer(s)." };
}

/* ---------- 6. SHAKES (5 Presets) ---------- */
function AppleFX_runShakes(comp, presetId, presetName, params) {
    var layers = comp.selectedLayers || [];
    var lyr = null;

    if (layers.length > 0) {
        lyr = layers[0];
    } else if (comp.layers && comp.layers.addSolid) {
        lyr = comp.layers.addSolid([1, 1, 1], "AppleFX · " + presetName, comp.width, comp.height, 1);
        lyr.adjustmentLayer = true;
        lyr.inPoint = comp.time;
    }
    if (!lyr) return { ok: false, message: "Select a layer or open a composition." };

    var intensity = Number(params && params.intensity) || 55;
    var rotation = Number(params && params.rotation) || 2;
    var freq = Number(params && params.frequency) || 3;
    var settle = Number(params && params.settle) || 6;

    AppleFX_addSlider(lyr, "AFX Intensity", intensity);
    AppleFX_addSlider(lyr, "AFX Rotation", rotation);
    AppleFX_addSlider(lyr, "AFX Frequency", freq);
    AppleFX_addSlider(lyr, "AFX Settle", settle);

    var xf = lyr.property("ADBE Transform Group");
    if (xf) {
        var tStart = comp.time.toFixed(4);
        var posExpr =
            'var t = Math.max(0, time - ' + tStart + ');\n' +
            'var amp = effect("AFX Intensity")(1);\n' +
            'var f = effect("AFX Frequency")(1);\n' +
            'var d = effect("AFX Settle")(1);\n' +
            'var dec = Math.exp(-d * t);\n';

        if (presetId === "bump") {
            posExpr += 'value + [0, -Math.sin(t * f * Math.PI * 4) * amp * dec];';
        } else if (presetId === "whip-shake") {
            posExpr += 'value + [Math.sin(t * f * Math.PI * 4) * amp * dec, 0];';
        } else {
            posExpr += 'var w = wiggle(f * 3, amp * dec) - value;\nvalue + w;';
        }
        xf.property("ADBE Position").expression = posExpr;

        var rotP = xf.property("ADBE Rotate Z");
        if (rotP && rotP.canSetExpression) {
            rotP.expression =
                'var t = Math.max(0, time - ' + tStart + ');\n' +
                'var r = effect("AFX Rotation")(1);\n' +
                'var f = effect("AFX Frequency")(1);\n' +
                'var d = effect("AFX Settle")(1);\n' +
                'value + Math.sin(t * f * Math.PI * 4) * r * Math.exp(-d * t);';
        }

        if (presetId === "zoom-punch") {
            xf.property("ADBE Scale").expression =
                'var t = Math.max(0, time - ' + tStart + ');\n' +
                'var p = (effect("AFX Intensity")(1) / 3) * Math.exp(-effect("AFX Settle")(1) * t);\n' +
                'value.length === 3 ? [value[0]+p, value[1]+p, value[2]] : [value[0]+p, value[1]+p];';
        }
    }

    lyr.motionBlur = true;
    comp.motionBlur = true;
    return { ok: true, message: 'Applied "' + presetName + '" shake to "' + lyr.name + '".' };
}

/* ---------- 7. EXPRESSIONS (11 Presets) ---------- */
function AppleFX_buildExpressionString(presetId, freq, amp, oct) {
    var f = Number(freq) || 2;
    var a = Number(amp) || 30;
    var o = Math.max(1, Math.round(Number(oct) || 1));

    if (presetId === "exp-wiggle") {
        return "var freq = " + f + ";\nvar amp = " + a + ";\nvar octaves = " + o + ";\nwiggle(freq, amp, octaves);";
    }
    if (presetId === "exp-bounce" || presetId === "exp-bounce-out") {
        return (
            "var freq = " + f + ";\nvar decay = 5;\nvar n = 0;\n" +
            "if (numKeys > 0) { n = nearestKey(time).index; if (key(n).time > time) n--; }\n" +
            "if (n > 0) {\n" +
            "  var t = time - key(n).time;\n" +
            "  var v = velocityAtTime(key(n).time - thisComp.frameDuration/10);\n" +
            "  value + v * (Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t) / (freq * 2 * Math.PI));\n" +
            "} else { value; }"
        );
    }
    if (presetId === "exp-loop-out") {
        return 'numKeys > 1 ? loopOut("cycle") : value;';
    }
    if (presetId === "exp-random-seed") {
        return (
            "seedRandom(index, false);\n" +
            "wiggle(" + f + ", " + a + ", " + o + ");"
        );
    }
    if (presetId === "exp-sine-wave" || presetId === "exp-hover-float") {
        var mult = (presetId === "exp-hover-float") ? (a * 0.4).toFixed(1) : a;
        return (
            "var s = Math.sin(time * " + f + " * Math.PI * 2) * " + mult + ";\n" +
            "(typeof value === 'object' && value.length) ? (value.length === 3 ? [value[0], value[1]+s, value[2]] : [value[0], value[1]+s]) : (value + s);"
        );
    }
    if (presetId === "exp-throw") {
        return (
            "var v = " + a + ";\nvar t = Math.max(0, time - inPoint);\n" +
            "var d = v * (1 - Math.exp(-" + f + " * t));\n" +
            "(typeof value === 'object' && value.length) ? [value[0] + d, value[1]] : (value + d);"
        );
    }
    if (presetId === "exp-breathe") {
        return (
            "var s = Math.sin(time * " + f + " * Math.PI * 2) * " + (a * 0.25).toFixed(2) + ";\n" +
            "(typeof value === 'object' && value.length) ? (value.length === 3 ? [value[0]+s, value[1]+s, value[2]] : [value[0]+s, value[1]+s]) : (value + s);"
        );
    }
    if (presetId === "exp-auto-fade") {
        var fadeDur = Math.max(0.1, (1 / Math.max(0.2, f))).toFixed(2);
        return (
            "var d = " + fadeDur + ";\n" +
            "if (time < inPoint + d) linear(time, inPoint, inPoint + d, 0, value);\n" +
            "else if (time > outPoint - d) linear(time, outPoint - d, outPoint, value, 0);\n" +
            "else value;"
        );
    }
    if (presetId === "exp-flicker") {
        return (
            "posterizeTime(" + Math.max(4, Math.round(f * 6)) + ");\n" +
            "var r = random(0, 100);\n" +
            "(typeof value === 'object' && value.length) ? value : Math.max(0, Math.min(100, value - (r < 35 ? " + a + " : 0)));"
        );
    }
    return "wiggle(" + f + ", " + a + ");";
}

function AppleFX_resolveTargetProp(layer, targetName, presetId) {
    // 1. Check explicitly selected canSetExpression property if target is Auto
    if (targetName === "Auto" && layer.selectedProperties) {
        for (var i = 0; i < layer.selectedProperties.length; i++) {
            var sp = layer.selectedProperties[i];
            if (sp && sp.canSetExpression) return sp;
        }
    }
    var xf = layer.property("ADBE Transform Group");
    if (!xf) return null;

    var effTarget = targetName;
    if (effTarget === "Auto") {
        if (presetId === "exp-breathe") effTarget = "Scale";
        else if (presetId === "exp-auto-fade" || presetId === "exp-flicker") effTarget = "Opacity";
        else effTarget = "Position";
    }

    if (effTarget === "Scale") return xf.property("ADBE Scale");
    if (effTarget === "Rotation") return xf.property("ADBE Rotate Z") || xf.property("ADBE Orientation");
    if (effTarget === "Opacity") return xf.property("ADBE Opacity");
    return xf.property("ADBE Position");
}

function AppleFX_runExpressions(comp, presetId, presetName, params) {
    var layers = comp.selectedLayers || [];
    if (layers.length === 0) {
        return { ok: false, message: "Select at least 1 layer to apply expression." };
    }

    var target = (params && params.target) ? params.target : "Auto";
    var expr = AppleFX_buildExpressionString(
        presetId,
        params && params.frequency,
        params && params.amplitude,
        params && params.octaves
    );

    var appliedCount = 0;
    for (var i = 0; i < layers.length; i++) {
        var prop = AppleFX_resolveTargetProp(layers[i], target, presetId);
        if (prop && prop.canSetExpression) {
            prop.expression = expr;
            appliedCount++;
        }
    }

    if (appliedCount === 0) {
        return { ok: false, message: "Selected property does not support expressions." };
    }
    return { ok: true, message: 'Applied "' + presetName + '" expression to ' + appliedCount + " property(s)." };
}

/* ---------- Main Entry Point from CEP UI & ScriptUI ---------- */
function AppleFX_apply(jsonPayloadStr) {
    var payload;
    try {
        payload = (typeof jsonPayloadStr === "string") ? AppleFX_parseJSON(jsonPayloadStr) : jsonPayloadStr;
    } catch (e) {
        return AppleFX_toJSON({ ok: false, message: "Invalid payload JSON: " + e.toString() });
    }

    var comp = AppleFX_getActiveComp();
    if (!comp) {
        return AppleFX_toJSON({ ok: false, message: "Please open or select a Composition in After Effects first." });
    }

    var cat = payload.category;
    var presetId = payload.presetId;
    var presetName = payload.presetName || presetId;
    var params = payload.params || {};
    var result;

    app.beginUndoGroup("AppleFX: " + presetName);
    try {
        if (cat === "easing") result = AppleFX_runEasing(comp, presetId, params);
        else if (cat === "text") result = AppleFX_runText(comp, presetId, presetName, params);
        else if (cat === "transitions") result = AppleFX_runTransitions(comp, presetId, presetName, params);
        else if (cat === "glass") result = AppleFX_runGlass(comp, presetId, presetName, params);
        else if (cat === "styles") result = AppleFX_runStyles(comp, presetId, presetName, params);
        else if (cat === "shakes") result = AppleFX_runShakes(comp, presetId, presetName, params);
        else if (cat === "expressions") result = AppleFX_runExpressions(comp, presetId, presetName, params);
        else result = { ok: false, message: "Unknown category: " + cat };
    } catch (err) {
        result = { ok: false, message: "AE Error: " + err.toString() };
    } finally {
        app.endUndoGroup();
    }

    return AppleFX_toJSON(result);
}
