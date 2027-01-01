using System;
using System.Drawing;
using System.Windows.Forms;
using Axiom;
using Shortcut = Axiom.Shortcut;
class Check {
    static int n;
    static void Is(bool ok) { if(!ok)throw new Exception("Test "+(n+1)+" failed"); n++; }
    [STAThread] static void Main() {
        Is(!Shortcut.Valid(Keys.K)); Is(!Shortcut.Valid(Keys.Shift|Keys.K)); Is(!Shortcut.Valid(Keys.Control|Keys.F12));
        Is(Shortcut.Valid(Keys.Control|Keys.Alt|Keys.K));
        Is(Local.Target("Hey AXIOM, open Photos!")=="photos");
        Is(Local.Target("Ouvre Téléphone")=="telephone");
        Is(!Local.ValidName(Local.Target("open https://example.com")));
        Is(!Local.ValidApp(@"\\server\path\test.exe"));
        Is(!Local.ValidApp(@"C:\example.cmd"));
        Is(Local.Sound("volume up")==10); Is(Local.Sound("open volume up")==0);
        Is(Local.Settings("wifi")=="ms-settings:network-wifi");
        Is(Local.Settings("cmd")==null);
        Is(Local.Target("Hey AXIOM, open YouTube!")=="youtube");
        Is(Local.Target("OK Axiome, ouvre You Tube.")=="youtube");
        Is(Local.QuickLaunch("Open YouTube",true,true,false,false));
        Is(!Local.QuickLaunch("Open YouTube",true,false,false,false));
        Is(!Local.QuickLaunch("Open YouTube",false,true,true,true));
        Is(!Local.QuickLaunch("Open YouTube and settings",true,true,true,true));
        Is(!Local.QuickLaunch("Don't open YouTube",true,true,true,true));
        Is(!Local.QuickLaunch("Open WiFi",true,true,true,true));
        Is(Local.QuickLaunch("Open Photos",true,false,true,false));
        Is(!Local.QuickLaunch("Open photos",true,true,false,false));
        Is(!Local.QuickLaunch("Click",true,true,true,true));
        Point delta;
        Is(Local.MouseCommand("Hey AXIOM, mouse right 40",out delta)=="move" && delta.X==40);
        Is(Local.MouseCommand("Souris à gauche 12",out delta)=="move" && delta.X==-12);
        Is(Local.MouseCommand("mouse down 800",out delta)=="");
        Is(Local.MouseCommand("mouse click",out delta)=="");
        Is(!Local.QuickLaunch("mouse left",true,true,true,false));
        Is(Local.QuickLaunch("mouse left",true,false,false,true));
        Is(Surface.Clamp(new Point(310,-5),new Rectangle(0,0,300,120),new Size(10,10))==new Point(290,0));
        Is(Surface.Clamp(new Point(-700,10),new Rectangle(-500,0,500,700),new Size(1,1))==new Point(-500,10));
        using(var form=new Form())
        using(var other=new Form())
        using(var a=new Shortcut(form.Handle))
        using(var b=new Shortcut(other.Handle)) {
            var key=Keys.Control|Keys.Shift|Keys.Alt|Keys.F9;
            var key2=Keys.Control|Keys.Shift|Keys.Alt|Keys.F10;
            Is(a.Bind(key));
            Is(b.Bind(key2));
            Is(!b.Bind(key));
            Is(b.Current==key2);
            a.Dispose(); Is(b.Bind(key));
            Is(a.Bind(key2));
        }
        Console.WriteLine(n+" checks passed including real RegisterHotKey ownership, conflict and release");
    }
}
