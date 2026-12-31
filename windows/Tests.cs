using System;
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
