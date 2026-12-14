/*
 * AppleFX Standalone ScriptUI Dockable Panel (Pure ES3 ExtendScript)
 * Works via VS Code F5, File > Scripts > Run Script File, or Window > MyAEScript.jsx.
 * For the full HTML/CSS/Canvas studio UI, open Window > Extensions > AppleFX.
 */
(function (thisObj) {
    // Load AppleFX Host Engine if not already loaded
    if (typeof AppleFX_apply === "undefined") {
        var thisFile = new File($.fileName);
        var candidates = [
            new File(thisFile.parent.parent.fsName + "/host/AppleFX.jsx"),
            new File(thisFile.parent.fsName + "/AppleFX.jsx")
        ];
        for (var c = 0; c < candidates.length; c++) {
            if (candidates[c].exists) {
                $.evalFile(candidates[c]);
                break;
            }
        }
    }

    var CATALOG = [
        {
            id: "easing", label: "Easing (9)",
            items: [
                { id: "apple-standard", name: "Apple Standard", p: [0.4, 0, 0.2, 1] },
                { id: "emphasized", name: "Emphasized", p: [0.2, 0, 0, 1] },
                { id: "decelerated", name: "Decelerated", p: [0, 0, 0.2, 1] },
                { id: "accelerated", name: "Accelerated", p: [0.4, 0, 1, 1] },
                { id: "spring-soft", name: "Spring · Soft", p: [0.22, 1.15, 0.36, 1] },
                { id: "spring-bouncy", name: "Spring · Bouncy", p: [0.34, 1.45, 0.45, 1] },
                { id: "snap", name: "Snap", p: [0.16, 1.4, 0.3, 1] },
                { id: "anticipate", name: "Anticipate", p: [0.6, -0.3, 0.4, 1] },
                { id: "bouncy", name: "Bouncy", p: [0.34, 1.56, 0.64, 1] }
            ]
        },
        {
            id: "text", label: "Text (24)",
            items: [
                { id: "hero-reveal", name: "Hero Reveal" },
                { id: "slide-up", name: "Slide Up" },
                { id: "slide", name: "Slide" },
                { id: "scale-bounce", name: "Scale Bounce" },
                { id: "color-scale", name: "Color Scale" },
                { id: "skew-color", name: "Skew Color" },
                { id: "word-stagger", name: "Word Stagger" },
                { id: "letter-stagger", name: "Letter Stagger" },
                { id: "word-bounce", name: "Word Bounce" },
                { id: "burst", name: "Burst" },
                { id: "typewriter", name: "Typewriter" },
                { id: "bounce-up", name: "Bounce Up" },
                { id: "bounce-rotate", name: "Bounce Rotate" },
                { id: "soft-bounce", name: "Soft Bounce" },
                { id: "iris", name: "Iris" },
                { id: "number-counter", name: "Number Counter" },
                { id: "elastic-in", name: "Elastic In" },
                { id: "scramble", name: "Scramble" },
                { id: "drift", name: "Drift" },
                { id: "hover", name: "Hover" },
                { id: "wiggle-letters", name: "Wiggle Letters" },
                { id: "breathe", name: "Breathe" },
                { id: "sway", name: "Sway" },
                { id: "wave", name: "Wave" }
            ]
        },
        {
            id: "transitions", label: "Transitions (12)",
            items: [
                { id: "pop-in", name: "Pop In" },
                { id: "zoom", name: "Zoom" },
                { id: "whip-pan", name: "Whip Pan" },
                { id: "spin-in", name: "Spin In" },
                { id: "blur-trans", name: "Blur" },
                { id: "iris-trans", name: "Iris" },
                { id: "rise", name: "Rise" },
                { id: "drop", name: "Drop" },
                { id: "pop", name: "Pop" },
                { id: "slide-trans", name: "Slide" },
                { id: "fade-trans", name: "Fade" },
                { id: "carousel", name: "Carousel" }
            ]
        },
        {
            id: "glass", label: "Glass (3)",
            items: [
                { id: "liquid-glass", name: "Liquid Glass" },
                { id: "colored-glass", name: "Colored Glass" },
                { id: "glass-object", name: "Glass Object" }
            ]
        },
        {
            id: "styles", label: "Styles (9)",
            items: [
                { id: "soft-shadow", name: "Soft Shadow" },
                { id: "glow", name: "Glow" },
                { id: "hairline", name: "Hairline" },
                { id: "inner-highlight", name: "Inner Highlight" },
                { id: "light-sweep", name: "Light Sweep" },
                { id: "display", name: "Display" },
                { id: "chrome", name: "Chrome" },
                { id: "liquid-color", name: "Liquid Color" },
                { id: "anamorphic-streak", name: "Anamorphic Streak" }
            ]
        },
        {
            id: "shakes", label: "Shakes (5)",
            items: [
                { id: "bump", name: "Bump" },
                { id: "zoom-punch", name: "Zoom Punch" },
                { id: "whip-shake", name: "Whip" },
                { id: "slam", name: "Slam" },
                { id: "jitter", name: "Jitter" }
            ]
        },
        {
            id: "expressions", label: "Expressions (11)",
            items: [
                { id: "exp-wiggle", name: "Wiggle" },
                { id: "exp-bounce", name: "Bounce" },
                { id: "exp-bounce-out", name: "Bounce Out" },
                { id: "exp-loop-out", name: "Loop Out" },
                { id: "exp-random-seed", name: "Random Seed" },
                { id: "exp-sine-wave", name: "Sine Wave" },
                { id: "exp-hover-float", name: "Hover Float" },
                { id: "exp-throw", name: "Throw" },
                { id: "exp-breathe", name: "Breathe" },
                { id: "exp-auto-fade", name: "Auto-Fade" },
                { id: "exp-flicker", name: "Flicker" }
            ]
        }
    ];

    function buildUI(container) {
        var win = (container instanceof Panel)
            ? container
            : new Window("palette", "AppleFX 1.2.5", undefined, { resizeable: true });

        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 8;
        win.margins = 14;

        var title = win.add("statictext", undefined, "AppleFX 1.2.5 · by artronny (artronny.vercel.app)");
        title.alignment = ["center", "top"];

        var catNames = [];
        for (var i = 0; i < CATALOG.length; i++) catNames.push(CATALOG[i].label);

        var catGroup = win.add("group");
        catGroup.alignChildren = ["fill", "center"];
        catGroup.add("statictext", undefined, "Category:");
        var catDrop = catGroup.add("dropdownlist", undefined, catNames);
        catDrop.selection = 1; // Text default

        var presetList = win.add("listbox", [0, 0, 240, 180], []);

        var dirGroup = win.add("group");
        dirGroup.add("statictext", undefined, "Direction:");
        var dirDrop = dirGroup.add("dropdownlist", undefined, ["in", "out"]);
        dirDrop.selection = 0;

        var durGroup = win.add("group");
        durGroup.add("statictext", undefined, "Duration (s):");
        var durInput = durGroup.add("edittext", undefined, "0.80");
        durInput.characters = 6;

        var statusTxt = win.add("statictext", undefined, "Ready · Select layer & Apply");

        var btnApply = win.add("button", undefined, "Apply Preset");
        btnApply.preferredSize.height = 32;

        function populatePresets() {
            var idx = catDrop.selection ? catDrop.selection.index : 0;
            var cat = CATALOG[idx];
            presetList.removeAll();
            for (var j = 0; j < cat.items.length; j++) {
                presetList.add("item", cat.items[j].name);
            }
            presetList.selection = 0;
            btnApply.text = (cat.id === "glass") ? "Insert Glass" : "Apply Preset";
        }

        catDrop.onChange = populatePresets;
        populatePresets();

        btnApply.onClick = function () {
            if (typeof AppleFX_apply === "undefined") {
                alert("AppleFX.jsx host engine not found.");
                return;
            }
            var cIdx = catDrop.selection ? catDrop.selection.index : 0;
            var pIdx = presetList.selection ? presetList.selection.index : 0;
            var cat = CATALOG[cIdx];
            var item = cat.items[pIdx];
            var durVal = parseFloat(durInput.text);
            if (isNaN(durVal) || durVal <= 0) durVal = 0.8;

            var payload = {
                category: cat.id,
                presetId: item.id,
                presetName: item.name,
                params: {
                    easingP: item.p || [0.4, 0, 0.2, 1],
                    direction: dirDrop.selection ? dirDrop.selection.text : "in",
                    duration: durVal,
                    blur: 12,
                    scaleStart: 60,
                    width: 790,
                    height: 390,
                    radius: 150,
                    strength: 50,
                    glassHeight: 21,
                    frostBlur: 28,
                    glow: 55,
                    glowColor: "#5ac8fa",
                    distance: 12,
                    softness: 35,
                    opacity: 30,
                    intensity: 55,
                    rotation: 2,
                    frequency: 2,
                    settle: 6,
                    amplitude: 30,
                    octaves: 1,
                    target: "Auto"
                }
            };

            var raw = AppleFX_apply(payload);
            var res = AppleFX_parseJSON(raw);
            statusTxt.text = res.message;
            if (!res.ok) alert(res.message);
        };

        win.layout.layout(true);
        win.onResizing = win.onResize = function () {
            this.layout.resize();
        };

        if (win instanceof Window) {
            win.center();
            win.show();
        }
        return win;
    }

    buildUI(thisObj);
})(this);
