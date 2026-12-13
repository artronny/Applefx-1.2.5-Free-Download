(function (thisObj) {
    // ১. UI তৈরি করার ফাংশন
    function buildUI(thisObj) {
        var win = (thisObj instanceof Panel) 
            ? thisObj 
            : new Window("palette", "My AE Script", undefined, { resizeable: true });

        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 10;
        win.margins = 16;

        // টাইটেল টেক্সট
        var title = win.add("statictext", undefined, "After Effects Custom Tool");
        title.alignment = ["center", "top"];

        // অ্যাকশন বাটন
        var btnRun = win.add("button", undefined, "Run Action");
        btnRun.preferredSize.height = 35;

        // বাটন ক্লিক ইভেন্ট
        btnRun.onClick = function () {
            runMainLogic();
        };

        // রেসপন্সিভ লেআউট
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

    // ২. আপনার মূল কাজের লজিক এখানে লিখবেন
    function runMainLogic() {
        var comp = app.project.activeItem;
        if (!(comp && comp instanceof CompItem)) {
            alert("অনুগ্রহ করে প্রথমে একটি কম্পোজিশন (Composition) সিলেক্ট করুন!");
            return;
        }

        // Ctrl+Z দিয়ে যাতে একবারে Undo করা যায়
        app.beginUndoGroup("My Custom Action");
        try {
            // উদাহরণস্বরূপ: একটি নতুন সলিড লেয়ার তৈরি করা
            var solid = comp.layers.addSolid([0.2, 0.6, 1.0], "Script Solid", comp.width, comp.height, 1);
            alert("সফলভাবে '" + solid.name + "' তৈরি হয়েছে!");
        } catch (err) {
            alert("Error: " + err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    buildUI(thisObj);
})(this);
