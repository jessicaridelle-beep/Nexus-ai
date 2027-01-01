using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Axiom {
    // All coordinates are local to the physical monitor currently used by the assistant.
    internal static class Surface {
        public static Point Clamp(Point pt, Rectangle bounds, Size size) {
            return new Point(Math.Max(bounds.Left,Math.Min(pt.X,bounds.Right-size.Width)),
                             Math.Max(bounds.Top,Math.Min(pt.Y,bounds.Bottom-size.Height)));
        }
        public static void Drag(Form form,Control handle,Action tap) {
            Point start=Point.Empty,origin=Point.Empty;
            bool moving=false,down=false;
            handle.MouseDown+=delegate(object sender,MouseEventArgs e) {
                if(e.Button!=MouseButtons.Left)return;
                start=Cursor.Position; origin=form.Location; moving=false; down=true; handle.Capture=true;
            };
            handle.MouseMove+=delegate(object sender,MouseEventArgs e) {
                if(!down || !handle.Capture)return;
                Point at=Cursor.Position;
                int dx=at.X-start.X,dy=at.Y-start.Y;
                if(!moving && Math.Abs(dx)+Math.Abs(dy)<5)return;
                moving=true;
                form.Location=Clamp(new Point(origin.X+dx,origin.Y+dy),Screen.FromPoint(at).WorkingArea,form.Size);
            };
            handle.MouseUp+=delegate(object sender,MouseEventArgs e) {
                bool clicked=down && !moving && e.Button==MouseButtons.Left;
                down=false; handle.Capture=false;
                if(clicked && tap!=null)tap();
            };
        }
    }

    internal sealed class FloatingButton : Form {
        public FloatingButton(Action open,Action speak) {
            FormBorderStyle=FormBorderStyle.None; StartPosition=FormStartPosition.Manual;
            TopMost=true; ShowInTaskbar=false; AutoScaleMode=AutoScaleMode.None;
            Size=new Size(46,46); BackColor=Color.FromArgb(24,36,56);
            using(var shape=new GraphicsPath()) { shape.AddEllipse(0,0,46,46); Region=new Region(shape); }
            var screen=Screen.FromPoint(Cursor.Position).WorkingArea;
            Location=new Point(screen.Right-66,screen.Top+screen.Height/3);
            var mark=new Label { Text="A",ForeColor=Color.FromArgb(152,206,255),Dock=DockStyle.Fill,
                Font=new Font("Segoe UI",18,FontStyle.Bold), TextAlign=ContentAlignment.MiddleCenter,
                Cursor=Cursors.Hand,AccessibleName="AXIOM. Drag to move. Right-click for voice." };
            Controls.Add(mark);
            Surface.Drag(this,mark,open);
            mark.MouseUp+=delegate(object s,MouseEventArgs e) { if(e.Button==MouseButtons.Right)speak(); };
        }
    }

    // Only the visible Click control sends one press and release. A voice response, a URL,
    // a program launch or a mouse movement can never synthesize a click.
    internal sealed class MousePad : Form {
        [StructLayout(LayoutKind.Sequential)]
        struct MouseData { public int x,y; public uint data,flags,time; public UIntPtr extra; }
        [StructLayout(LayoutKind.Sequential)]
        struct Input { public uint type; public MouseData mouse; }
        [DllImport("user32.dll",SetLastError=true)]
        static extern uint SendInput(uint count,Input[] inputs,int size);
        sealed class Aim : Form {
            protected override bool ShowWithoutActivation { get {return true;} }
            protected override CreateParams CreateParams {
                get { var p=base.CreateParams; p.ExStyle|=0x08000000|0x80000|0x20|0x80; return p; }
            }
            public Aim() {
                FormBorderStyle=FormBorderStyle.None; ShowInTaskbar=false; TopMost=true;
                StartPosition=FormStartPosition.Manual; AutoScaleMode=AutoScaleMode.None;
                Size=new Size(25,25); BackColor=Color.Magenta; TransparencyKey=Color.Magenta;
            }
            protected override void OnPaint(PaintEventArgs e) {
                base.OnPaint(e);
                using(var border=new Pen(Color.FromArgb(16,28,40),4)) e.Graphics.DrawEllipse(border,2,2,20,20);
                using(var ink=new Pen(Color.DeepSkyBlue,2)) e.Graphics.DrawEllipse(ink,2,2,20,20);
                e.Graphics.FillEllipse(Brushes.White,10,10,5,5);
            }
        }
        readonly Aim aim=new Aim();
        readonly Label help=new Label();
        Point point;
        readonly Rectangle area;
        public MousePad(Rectangle monitor) {
            area=monitor; point=new Point(area.Left+area.Width/2,area.Top+area.Height/2);
            FormBorderStyle=FormBorderStyle.None; StartPosition=FormStartPosition.Manual;
            AutoScaleMode=AutoScaleMode.None; TopMost=true; ShowInTaskbar=false;
            ClientSize=new Size(252,214); BackColor=Color.FromArgb(18,24,37);
            ForeColor=Color.FromArgb(183,218,255); Font=new Font("Segoe UI",10);
            Location=Surface.Clamp(new Point(area.Right-278,area.Bottom-240),area,Size);
            var head=new Label { Text="AXIOM   ·   Drag panel", Cursor=Cursors.SizeAll,TextAlign=ContentAlignment.MiddleCenter };
            head.SetBounds(0,0,252,36); Controls.Add(head); Surface.Drag(this,head,null);
            help.Text="Slide here to aim"; help.TextAlign=ContentAlignment.MiddleCenter;
            help.BackColor=Color.FromArgb(29,43,65); help.SetBounds(9,36,234,120); Controls.Add(help);
            Point last=Point.Empty;
            help.MouseDown+=delegate(object s,MouseEventArgs e) { if(e.Button==MouseButtons.Left){last=e.Location; help.Capture=true;} };
            help.MouseMove+=delegate(object s,MouseEventArgs e) {
                if(e.Button!=MouseButtons.Left || !help.Capture)return;
                Shift((e.X-last.X)*2,(e.Y-last.Y)*2); last=e.Location;
            };
            help.MouseUp+=delegate { help.Capture=false; };
            var click=new Button {Text="Click",FlatStyle=FlatStyle.Flat,TabStop=false};
            click.SetBounds(9,165,112,39); Controls.Add(click); click.Click+=delegate { Tap(); };
            var close=new Button {Text="Close",FlatStyle=FlatStyle.Flat};
            close.SetBounds(131,165,112,39); Controls.Add(close); close.Click+=delegate { Close(); };
            KeyPreview=true;
            KeyDown+=delegate(object s,KeyEventArgs e) { if(e.KeyCode==Keys.Escape) { e.SuppressKeyPress=true; Close(); } };
            Shown+=delegate { Shift(0,0); aim.Show(); };
            FormClosed+=delegate { aim.Dispose(); };
        }
        public void Shift(int dx,int dy) {
            point=Surface.Clamp(new Point(point.X+dx,point.Y+dy),area,new Size(1,1));
            aim.Location=new Point(point.X-12,point.Y-12);
            help.Text="Slide here to aim";
        }
        void Tap() {
            if(!aim.Visible || Control.ModifierKeys!=Keys.None || !area.Contains(point))return;
            foreach(Form f in Application.OpenForms) {
                if(f!=aim && f.Visible && f.Bounds.Contains(point)) { help.Text="Move AXIOM out of the way"; return; }
            }
            Point previous=Cursor.Position;
            try {
                Cursor.Position=point;
                if(Cursor.Position!=point){help.Text="Pointer unavailable";return;}
                var events=new Input[2];
                events[0].mouse.flags=2; events[1].mouse.flags=4;
                int size=Marshal.SizeOf(typeof(Input));
                uint sent=SendInput(2,events,size);
                if(sent==1)SendInput(1,new Input[]{events[1]},size);
                help.Text=sent==2?"Slide here to aim":"Windows blocked this click";
            } finally { Cursor.Position=previous; }
        }
    }
}
