// AXIOM Windows companion. Build with the .NET Framework 4.x compiler.
// Only the OS-registered combination reaches this process when another app has focus.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Speech.Recognition;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Axiom {
    internal sealed class Shortcut : IDisposable {
        [DllImport("user32.dll", SetLastError=true)]
        static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint key);
        [DllImport("user32.dll", SetLastError=true)]
        static extern bool UnregisterHotKey(IntPtr window, int id);

        public const int Message = 0x312;
        public int Id { get; private set; }
        public Keys Current { get; private set; }
        readonly IntPtr handle;
        public Shortcut(IntPtr handle) { this.handle = handle; }
        public static bool Valid(Keys combo) {
            int k = (int)(combo & Keys.KeyCode);
            return (combo & (Keys.Control | Keys.Alt)) != 0 &&
                (combo & ~(Keys.Control | Keys.Alt | Keys.Shift | Keys.KeyCode)) == 0 &&
                ((k >= 65 && k <= 90) || (k >= 48 && k <= 57) || (k >= 112 && k <= 122));
        }
        public bool Bind(Keys combo) {
            if (combo == Current) return combo != Keys.None;
            if (!Valid(combo)) return false;
            uint flags = 0x4000; // MOD_NOREPEAT
            if ((combo & Keys.Control) != 0) flags |= 2;
            if ((combo & Keys.Alt) != 0) flags |= 1;
            if ((combo & Keys.Shift) != 0) flags |= 4;
            int next = Id == 71 ? 72 : 71;
            // Keep the existing binding intact if another program owns the new shortcut.
            if (!RegisterHotKey(handle, next, flags, (uint)(combo & Keys.KeyCode))) return false;
            Dispose();
            Current = combo; Id = next;
            return true;
        }
        public void Dispose() {
            if (Id != 0) UnregisterHotKey(handle, Id);
            Current = Keys.None; Id = 0;
        }
    }

    internal static class Local {
        public const string Site = "https://jessicaridelle-beep.github.io/Nexus-ai/?axiom=1";
        public static string Normalize(string raw) {
            string s = raw.Normalize(NormalizationForm.FormD).ToLowerInvariant();
            return Regex.Replace(Regex.Replace(s, @"\p{M}+", "").Trim(' ','.','?','!',','), @"\s+", " ");
        }
        public static string Target(string raw) {
            string q = Regex.Replace(Normalize(raw), @"^(?:hey |hi |ok |okay |salut )?axiome?[, ]+", "");
            q = Regex.Replace(q, @"^(?:can you |could you |peux-tu |tu peux |kan je )?(?:please )?", "");
            var match = Regex.Match(q, @"^(?:open|launch|start|ouvre|lance|offne|starte|abre) (?:the |my |le |la |de |het )?(?:app )?(.+)$");
            string name=match.Success ? match.Groups[1].Value : "";
            return name=="you tube"?"youtube":name;
        }
        public static string MouseCommand(string raw, out Point offset) {
            offset=Point.Empty;
            string q=Regex.Replace(Normalize(raw),@"^(?:hey |hi |ok |okay |salut )?axiome?[, ]+", "");
            if(Regex.IsMatch(q,@"^(?:(?:open|show|start) (?:the )?)?(?:virtual )?(?:mouse|touchpad)$|^(?:ouvre |affiche )?(?:la )?souris$"))return "show";
            if(Regex.IsMatch(q,@"^(?:hide|close|stop) (?:the )?mouse$|^(?:cache|ferme) (?:la )?souris$"))return "hide";
            Match m=Regex.Match(q,@"^(?:(?:move (?:the )?)?(?:mouse|cursor)|souris) (?:a |vers le )?(left|right|up|down|gauche|droite|haut|bas)(?: ([0-9]{1,3}))?$");
            if(!m.Success)return "";
            int n=m.Groups[2].Success?Int32.Parse(m.Groups[2].Value):48;
            if(n<1 || n>400)return "";
            switch(m.Groups[1].Value) {
                case "left": case "gauche": offset.X=-n; break;
                case "right": case "droite": offset.X=n; break;
                case "up": case "haut": offset.Y=-n; break;
                case "down": case "bas": offset.Y=n; break;
            }
            return "move";
        }
        public static bool QuickLaunch(string raw,bool instant,bool youtube,bool allowed,bool mouse) {
            if(!instant)return false;
            Point pt;
            if(MouseCommand(raw,out pt)!="")return mouse;
            string target=Target(raw);
            return ValidName(target) && Settings(target)==null &&
                !Regex.IsMatch(target,@" (and|then|et|puis|en dan|und dann) ") &&
                (allowed || (target=="youtube" && youtube));
        }
        public static bool ValidApp(string path) {
            try {
                return !String.IsNullOrEmpty(path) && Regex.IsMatch(path, @"^[A-Za-z]:\\") &&
                    path.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && Path.GetFullPath(path) == path &&
                    new DriveInfo(Path.GetPathRoot(path)).DriveType == DriveType.Fixed && File.Exists(path);
            } catch { return false; }
        }
        public static bool ValidName(string name) {
            return Regex.IsMatch(name, @"^[\p{L}\p{N}][\p{L}\p{N} .()+_-]{0,59}$");
        }
        public static int Sound(string q) {
            if (Regex.IsMatch(q, @"^(?:volume up|turn up the volume|monte le son|augmente le volume|plus fort|volume omhoog|lauter)$")) return 10;
            if (Regex.IsMatch(q, @"^(?:volume down|turn down the volume|baisse le son|baisse le volume|moins fort|volume omlaag|leiser)$")) return 9;
            if (Regex.IsMatch(q, @"^(?:toggle mute|toggle sound|basculer le son|mute toggle)$")) return 8;
            return 0;
        }
        public static string Settings(string name) {
            switch (name) {
                case "settings": case "parametres": case "instellingen": case "einstellungen": return "ms-settings:";
                case "display": case "display settings": case "affichage": return "ms-settings:display";
                case "sound": case "sound settings": case "son": return "ms-settings:sound";
                case "bluetooth": case "bluetooth settings": return "ms-settings:bluetooth";
                case "wifi": case "wi-fi": case "wi-fi settings": return "ms-settings:network-wifi";
                default: return null;
            }
        }
    }

    internal sealed class Bar : Form {
        [DllImport("user32.dll", CharSet=CharSet.Unicode)]
        static extern IntPtr SendMessage(IntPtr handle, int msg, IntPtr wp, IntPtr lp);
        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr handle);
        static readonly Color Ink = Color.FromArgb(242,246,255), PanelColor = Color.FromArgb(18,24,37);
        static readonly Color Accent = Color.FromArgb(143,201,255);
        readonly TextBox input = new TextBox();
        readonly Panel setup = new Panel();
        readonly Label state = new Label(), keys = new Label();
        readonly Button mic, record;
        readonly CheckBox device = new CheckBox();
        readonly CheckBox floating=new CheckBox(), quick=new CheckBox(), youtube=new CheckBox(), mouse=new CheckBox();
        FloatingButton dot;
        MousePad pad;
        readonly ComboBox apps = new ComboBox();
        readonly TextBox alias = new TextBox();
        readonly NotifyIcon tray = new NotifyIcon();
        readonly RegistryKey prefs = Registry.CurrentUser.CreateSubKey(@"Software\AXIOM\Companion");
        readonly RegistryKey programs;
        readonly Shortcut shortcut;
        SpeechRecognitionEngine recognizer;
        bool listening, recording, picking;
        const int W = 496;
        const int H = 89;

        Button ActionButton(Control parent, string title, int x, int y, int width, Action action) {
            var b = new Button { Text=title, ForeColor=Accent, BackColor=Color.FromArgb(31,43,64),
                FlatStyle=FlatStyle.Flat, Location=new Point(x,y), Size=new Size(width,34), Cursor=Cursors.Hand };
            b.FlatAppearance.BorderSize = 0;
            b.Click += delegate { action(); };
            parent.Controls.Add(b); return b;
        }
        void TextLine(Control parent, Label label, string text, int x, int y, int width, int height) {
            label.SetBounds(x,y,width,height); label.Text=text; label.ForeColor=Ink;
            label.TextAlign=ContentAlignment.MiddleLeft; label.UseMnemonic=false; parent.Controls.Add(label);
        }
        void Say(string text) { state.Text=text; }
        void Position() {
            var area = Screen.FromPoint(Cursor.Position).WorkingArea;
            Location = new Point(area.Left+Math.Max(0,(area.Width-Width)/2), area.Top+12);
        }
        void Option(CheckBox box,string title,int x,int y,int width) {
            box.Text=title; box.SetBounds(x,y,width,32); setup.Controls.Add(box);
        }
        bool EnabledSetting(string key) { return (int)prefs.GetValue(key,0)==1; }
        void LoadOptions() {
            floating.Checked=EnabledSetting("Floating");
            quick.Checked=EnabledSetting("Quick");
            youtube.Checked=EnabledSetting("YouTube");
            mouse.Checked=EnabledSetting("Mouse");
        }
        void ApplyOptions() {
            prefs.SetValue("Floating",floating.Checked?1:0);
            prefs.SetValue("Quick",quick.Checked?1:0);
            prefs.SetValue("YouTube",youtube.Checked?1:0);
            prefs.SetValue("Mouse",mouse.Checked?1:0);
            if(!mouse.Checked && pad!=null)pad.Close();
            ToggleSetup(false); UpdateDot(); Say("Ready. Right-click the floating A to speak.");
        }
        void UpdateDot() {
            if(!EnabledSetting("Floating")) { if(dot!=null)dot.Close(); return; }
            if(dot==null) {
                dot=new FloatingButton(OpenBar,delegate { OpenBar(); if(setup.Visible)ToggleSetup(false); Listen(); });
                dot.FormClosed+=delegate { dot=null; };
                dot.Show();
            }
        }
        void Pointer(string command,Point offset) {
            if(command=="hide"){if(pad!=null)pad.Close();input.Clear();return;}
            if(!EnabledSetting("Mouse")){ ToggleSetup(true); Say("Enable Virtual mouse and press OK.");return; }
            if(pad==null) {
                pad=new MousePad(Screen.FromControl(this).WorkingArea);
                pad.FormClosed+=delegate { pad=null; };
                pad.Show();
            }
            pad.Shift(offset.X,offset.Y); Dismiss();
        }
        void OpenBar() {
            Position(); Show(); Activate(); SetForegroundWindow(Handle); input.Focus();
        }
        void Dismiss() {
            StopListening(); ToggleSetup(false); input.Clear(); Say(""); Hide();
        }
        void ToggleSetup(bool open) {
            StopListening(); recording=false; setup.Visible=open;
            LoadOptions();
            ClientSize=new Size(W,H+(open?Math.Min(462,Math.Max(200,Screen.FromPoint(Cursor.Position).WorkingArea.Height-H-28)):0));
            setup.Height=ClientSize.Height-H;
            ShowKeys(); Position();
            if (open) record.Focus(); else input.Focus();
        }
        void ShowKeys() {
            record.Text=recording?"Cancel":"Set shortcut";
            keys.Text=recording ? "Press the combination now. Esc cancels." :
                shortcut.Current==Keys.None?"No shortcut assigned":new KeysConverter().ConvertToString(shortcut.Current);
            keys.ForeColor=Accent;
        }

        public Bar() {
            Text="AXIOM"; Font=new Font("Segoe UI", 10); BackColor=PanelColor; ForeColor=Ink;
            FormBorderStyle=FormBorderStyle.None; StartPosition=FormStartPosition.Manual;
            TopMost=true; ShowInTaskbar=false; AutoScaleMode=AutoScaleMode.None; ClientSize=new Size(W,H);
            programs=prefs.CreateSubKey("Apps");
            shortcut=new Shortcut(Handle);
            var logo = ActionButton(this,"A",10,10,34,Web);
            logo.AccessibleName="Open AXIOM web chat";
            input.BackColor=PanelColor; input.ForeColor=Ink; input.BorderStyle=BorderStyle.None;
            input.SetBounds(55,16,174,28); input.MaxLength=4000; input.AccessibleName="AXIOM";
            Controls.Add(input);
            var aim=ActionButton(this,"◎",234,10,44,delegate { Pointer("show",Point.Empty); });
            aim.AccessibleName="Virtual mouse";
            mic=ActionButton(this,"Mic",284,10,46,Listen);
            var send=ActionButton(this,"↑",334,10,38,Run); send.AccessibleName="Send";
            ActionButton(this,"Setup",376,10,66,delegate { Say(""); ToggleSetup(!setup.Visible); });
            var close=ActionButton(this,"×",446,10,40,Dismiss); close.AccessibleName="Hide AXIOM";
            TextLine(this,state,"",15,47,466,38);
            setup.AutoScroll=true; setup.SetBounds(0,H,W,462); setup.Visible=false; Controls.Add(setup);
            TextLine(setup,new Label(),"Choose a system-wide shortcut. Use Ctrl or Alt with a letter, digit or F1–F11. Shift is optional. AXIOM stays in the tray while running.",15,0,466,55);
            TextLine(setup,keys,"",15,57,466,28);
            record=ActionButton(setup,"Set shortcut",15,90,160,delegate { recording=!recording; ShowKeys(); });
            ActionButton(setup,"Remove shortcut",182,90,160,delegate {
                recording=false; shortcut.Dispose(); prefs.DeleteValue("Keys",false); ShowKeys(); Say("Shortcut removed.");
            });
            device.SetBounds(15,129,462,40); device.Text="Allow volume changes and Windows settings";
            device.Checked=(int)prefs.GetValue("Device",0)==1;
            device.CheckedChanged+=delegate { prefs.SetValue("Device", device.Checked ? 1 : 0); };
            setup.Controls.Add(device);
            TextLine(setup,new Label(),"Allowed apps · choose a name and a local program. Only these programs can be opened by name.",15,174,466,44);
            alias.SetBounds(15,226,250,27); alias.MaxLength=60; alias.AccessibleName="App name";
            setup.Controls.Add(alias);
            ActionButton(setup,"Choose program…",273,222,205,ChooseApp);
            apps.DropDownStyle=ComboBoxStyle.DropDownList; apps.SetBounds(15,268,320,36);
            apps.AccessibleName="Allowed apps"; setup.Controls.Add(apps);
            ActionButton(setup,"Remove app",342,264,136,delegate {
                string name=apps.SelectedItem as string;
                if(name==null) return;
                programs.DeleteValue(name,false); RefreshApps(); Say("App removed.");
            });
            Option(floating,"Floating A on desktop",15,309,214);
            Option(mouse,"Virtual mouse",244,309,222);
            Option(youtube,"Allow YouTube in browser",15,342,229);
            Option(quick,"Run voice launches instantly",244,342,230);
            TextLine(setup,new Label(),"Right-click A to speak. Drag the pad to aim, then press Click.",15,373,462,34);
            ActionButton(setup,"Quit AXIOM",15,412,135,Close);
            ActionButton(setup,"OK",326,412,138,ApplyOptions);
            LoadOptions();
            RefreshApps();
            tray.Icon=SystemIcons.Application; tray.Text="AXIOM"; tray.Visible=true;
            var menu=new ContextMenuStrip();
            menu.Items.Add("Open AXIOM",null,delegate { OpenBar(); });
            menu.Items.Add("Setup",null,delegate { OpenBar(); ToggleSetup(true); });
            menu.Items.Add("Exit",null,delegate { Close(); });
            tray.ContextMenuStrip=menu;
            tray.MouseClick+=delegate(object sender,MouseEventArgs e) { if(e.Button==MouseButtons.Left) OpenBar(); };
            Shown+=delegate {
                UpdateDot(); Position();
                var saved=(Keys)(int)prefs.GetValue("Keys",0);
                if (saved==Keys.None || !shortcut.Bind(saved)) {
                    ToggleSetup(true);
                    if(saved!=Keys.None) Say("Shortcut unavailable. Choose a free combination.");
                } else input.Focus();
            };
        }
        void RefreshApps() {
            apps.Items.Clear();
            foreach(string name in programs.GetValueNames().OrderBy(x=>x)) apps.Items.Add(name);
            if(apps.Items.Count>0) apps.SelectedIndex=0;
        }
        void ChooseApp() {
            string name=Local.Normalize(alias.Text);
            if(!Local.ValidName(name) || Local.Settings(name)!=null) { Say("Enter a distinct app name first."); return; }
            if(programs.GetValue(name)!=null) { Say("That name is already assigned."); return; }
            picking=true; recording=false; ShowKeys();
            try {
                using(var dialog=new OpenFileDialog{Title="Choose a trusted application",Filter="Application (*.exe)|*.exe",CheckFileExists=true,RestoreDirectory=true}) {
                    if(dialog.ShowDialog(this)!=DialogResult.OK) return;
                    if(!Local.ValidApp(dialog.FileName)) { Say("Choose an executable on a local fixed drive."); return; }
                    programs.SetValue(name,dialog.FileName,RegistryValueKind.String);
                    alias.Clear(); RefreshApps(); apps.SelectedItem=name; Say("Added "+name+".");
                }
            } finally { picking=false; }
        }
        void Web() {
            StopListening();
            try {
                Process.Start(new ProcessStartInfo(Local.Site){UseShellExecute=true});
                if(input.Text.Length==0) Dismiss();
            } catch { Say("Could not open the browser."); }
        }
        void Run() {
            if(listening) { StopListening(); Say("Dictation stopped."); return; }
            string text=input.Text.Trim(), q=Local.Normalize(text), name=Local.Target(text);
            if(text.Length==0) return;
            if(q=="setup" || q=="configure axiom") { ToggleSetup(true); return; }
            Point offset;
            string movement=Local.MouseCommand(text,out offset);
            if(movement!=""){Pointer(movement,offset);return;}
            int sound=Local.Sound(q);
            string settings=Local.Settings(name);
            try {
                if(settings!=null || sound!=0) {
                    if(!device.Checked){ Say("Device controls are off in Setup."); return; }
                    if(sound!=0) {
                        SendMessage(Handle,0x0319,Handle,new IntPtr(sound<<16)); // WM_APPCOMMAND
                        input.Clear(); Say("Volume command sent to Windows."); return;
                    }
                    Process.Start(new ProcessStartInfo(settings){UseShellExecute=true}); Dismiss(); return;
                }
                if(name!="") {
                    if(!Local.ValidName(name)) { Say("That app name is invalid."); return; }
                    var path=programs.GetValue(name) as string;
                    if(name=="youtube" && EnabledSetting("YouTube") && path==null) {
                        Process.Start(new ProcessStartInfo("https://www.youtube.com/"){UseShellExecute=true}); Dismiss(); return;
                    }
                    if(!Local.ValidApp(path)) { Say("This app is not in the allowed list in Setup."); return; }
                    Process.Start(new ProcessStartInfo(path){UseShellExecute=false,Arguments="",WorkingDirectory=Path.GetDirectoryName(path)});
                    Dismiss(); return;
                }
                // A question stays here unless the user explicitly hands a draft to the browser.
                if (text.Length>1500) { Say("The browser handoff supports up to 1,500 characters."); return; }
                picking=true;
                var choice=MessageBox.Show(this,"Open this draft in AXIOM web chat? The text will be included in the browser link until the page loads. You choose when to send it.","AXIOM",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2);
                if(choice!=DialogResult.Yes) return;
                string target=Local.Site+"#axiom-draft="+Uri.EscapeDataString(text);
                if(target.Length>1980){ Say("This draft is too long for a browser link.");return; }
                Process.Start(new ProcessStartInfo(target){UseShellExecute=true}); Dismiss();
            } catch { Say("Windows could not complete that action."); }
            finally { picking=false; }
        }
        void StopListening() {
            listening=false; mic.Text="Mic";
            var old=recognizer; recognizer=null;
            if(old!=null) {
                try { old.RecognizeAsyncCancel(); } catch(InvalidOperationException) {}
                old.Dispose();
            }
        }
        void Listen() {
            if(listening) { StopListening(); Say("");return; }
            try {
                var engine=new SpeechRecognitionEngine(); recognizer=engine;
                engine.LoadGrammar(new DictationGrammar());
                engine.SetInputToDefaultAudioDevice();
                engine.RecognizeCompleted+=delegate(object sender,RecognizeCompletedEventArgs e) {
                    if(IsDisposed || !IsHandleCreated || engine!=recognizer) return;
                    string result=e.Cancelled || e.Error!=null || e.Result==null?"":e.Result.Text;
                    bool clear=result.Length>0 && e.Result.Confidence>=0.65f;
                    BeginInvoke(new Action(delegate {
                        if(engine!=recognizer)return;
                        StopListening();
                        if(String.IsNullOrWhiteSpace(result)){Say("No speech recognized.");return;}
                        input.Text=result; input.Focus(); input.SelectionStart=input.TextLength;
                        string target=Local.Target(result);
                        bool approved=Local.ValidName(target) && programs.GetValue(target)!=null;
                        if(clear && !setup.Visible && Local.QuickLaunch(result,EnabledSetting("Quick"),
                                EnabledSetting("YouTube"),approved,EnabledSetting("Mouse"))) { Run(); return; }
                        Say("Review the text before sending.");
                    }));
                };
                listening=true; mic.Text="Stop"; Say("Listening…");
                engine.RecognizeAsync(RecognizeMode.Single);
            } catch { StopListening(); Say("Windows speech recognition is unavailable."); }
        }
        protected override bool ProcessCmdKey(ref Message msg, Keys keyData) {
            if(recording) {
                if(keyData==Keys.Escape){ recording=false; ShowKeys(); return true; }
                if(!Shortcut.Valid(keyData))return true;
                if(!shortcut.Bind(keyData)){ Say("That shortcut is unavailable. Your previous key is unchanged."); return true; }
                prefs.SetValue("Keys",(int)keyData);
                recording=false; ShowKeys(); Say("System shortcut saved."); return true;
            }
            if(keyData==Keys.Escape) { if(setup.Visible) ToggleSetup(false); else Dismiss(); return true; }
            if(keyData==Keys.Enter && input.Focused){Run(); return true;}
            return base.ProcessCmdKey(ref msg,keyData);
        }
        protected override void WndProc(ref Message msg) {
            if(msg.Msg==Shortcut.Message && shortcut!=null && shortcut.Id!=0 && msg.WParam.ToInt32()==shortcut.Id) {
                if(!picking){ if(Visible && ContainsFocus) Dismiss(); else OpenBar(); }
                return;
            }
            base.WndProc(ref msg);
        }
        protected override void OnDeactivate(EventArgs e) {
            base.OnDeactivate(e);
            if(listening) StopListening();
            if(recording){recording=false; ShowKeys();}
        }
        protected override void OnFormClosed(FormClosedEventArgs e) {
            if(dot!=null)dot.Close();
            if(pad!=null)pad.Close();
            StopListening(); shortcut.Dispose();
            tray.Visible=false; tray.Dispose(); prefs.Dispose(); programs.Dispose();
            base.OnFormClosed(e);
        }
    }

    static class Program {
        [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
        [STAThread] static void Main() {
            bool first;
            using(var mutex=new Mutex(true,@"Local\AXIOM.Companion.1",out first)) {
                if(!first){ MessageBox.Show("AXIOM is running in the system tray.","AXIOM"); return; }
                SetProcessDPIAware(); Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new Bar());
                GC.KeepAlive(mutex);
            }
        }
    }
}
