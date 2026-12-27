"""Launch the built APK on a clean emulator and open only a temporary test file."""
import subprocess, time, re, struct
from pathlib import Path
import xml.etree.ElementTree as ET
out=Path('android-check')
out.mkdir(exist_ok=True)
def adb(*args):
    return subprocess.check_output(['adb',*args],timeout=45)
def shot(name):
    (out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p'))
def find(name,screen,bottom=False):
    for attempt in range(9):
        time.sleep(2)
        dest='/data/local/tmp/world-'+screen+str(attempt)+'.xml'
        try:
            adb('shell','uiautomator','dump',dest)
            xml=adb('exec-out','cat',dest)
            tree=ET.fromstring(xml)
        except (ET.ParseError,subprocess.CalledProcessError,subprocess.TimeoutExpired):
            shot(screen+'-retry')
            continue
        (out/(screen+'.xml')).write_bytes(xml)
        # A cold Android 15 runner can report an ANR in the stock launcher.
        # Never dismiss an error in the editor or another process.
        if attempt<3 and any(node.get('resource-id')=='android:id/alertTitle' and
                             node.get('text')=="Pixel Launcher isn't responding" for node in tree.iter()):
            wait=next((node for node in tree.iter() if node.get('resource-id')=='android:id/aerr_wait'),None)
            if wait is not None:
                shot(screen+'-launcher')
                l,t,r,b=map(int,re.findall(r'\d+',wait.get('bounds')))
                print('Waiting for Android launcher to recover')
                adb('shell','input','tap',str((l+r)//2),str((t+b)//2))
                continue
        candidates=[]
        for node in tree.iter():
            if node.get('resource-id','').endswith(':id/preview_icon'):continue
            if name in (node.get('text','')+' '+node.get('content-desc','')):
                l,t,r,b=map(int,re.findall(r'\d+',node.get('bounds')))
                if r>l and b>t:candidates.append(((l+r)//2,(t+b)//2))
        if candidates:
            target=max(candidates,key=lambda pt:pt[1]) if bottom else candidates[0]
            shot(screen)
            print('Found',name,'at',target,'matches',len(candidates))
            return tuple(map(str,target))
    shot(screen)
    (out/'crash.txt').write_bytes(adb('logcat','-d','-b','crash'))
    raise RuntimeError('Element not visible: '+name)
app='com.srmlmobile.saveeditor.world'
apk='app/build/outputs/apk/debug/app-debug.apk'
previous=Path('/tmp/srml-prev') / apk
def launch():
    adb('shell','am','start','-W','-n',app+'/com.srmlmobile.saveeditor.WorldActivity')
def check_light():
    # Sample the WebView margin, away from text, buttons and system bars.
    raw=adb('exec-out','screencap')
    width,height,fmt=struct.unpack_from('<III',raw)
    assert fmt in (1,2),fmt
    header=len(raw)-width*height*4
    assert header in (12,16),header
    pixel=header+4*((height//2)*width+3)
    assert min(raw[pixel:pixel+3])>200,raw[pixel:pixel+3]
def test_android_tools():
    # Test the real Android shell utilities on scratch files only. Shizuku's
    # binder and the game directory are not present on this clean emulator.
    commands=r"""
set -eu
d=$(mktemp -d /data/local/tmp/srml-tools-XXXXXX)
cd "$d"
mkdir -p 'pt saves'
printf 'before' > 'pt saves/world'
cp -p -- 'pt saves/world' 'copy'
cmp -s -- 'pt saves/world' 'copy'
cp -a -- 'pt saves' 'mirror'
diff -qr -- 'pt saves' 'mirror'
find 'mirror' -maxdepth 1 -type f -print0 >/dev/null
(umask 077; set -C; printf 'after' > 'pending')
(sync 'pending' 2>/dev/null || sync)
mv -n -- 'pending' 'pt saves/world'
test -f 'pending'
cmp -s -- 'pt saves/world' 'copy'
mv -f -- 'pending' 'pt saves/world'
test "$(cat -- 'pt saves/world')" = 'after'
printf 'tools-ok'
"""
    assert b'tools-ok' in adb('shell',commands)
    print('PASS Android toybox backup, compare, sync and rename on scratch data')
adb('shell','wm','size','1080x2340')
adb('shell','wm','density','420')
adb('shell','input','keyevent','82')
test_android_tools()
if previous.exists():
    assert b'Success' in adb('install','-r',str(previous))
    launch()
    adb('shell','input','tap',*find('Настройки','old-start'))
    adb('shell','input','tap',*find('Светлая','old-theme'))
    time.sleep(2)
    shot('before-upgrade')
    check_light()
assert b'Success' in adb('install','-r',apk)
launch()
try:
    if previous.exists():
        find('Открыть файл','after-upgrade')
        check_light()
        print('PASS adb install -r with the same test key, persisted WebView theme')
    adb('push','/tmp/mobile-template','/sdcard/Download/WorldTest')
    adb('shell','am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file:///sdcard/Download/WorldTest')
    adb('shell','input','tap',*find('Открыть файл','start'))
    adb('shell','input','tap',*find('Show roots','picker'))
    adb('shell','input','tap',*find('Downloads','roots'))
    target=find('WorldTest','downloads')
    adb('shell','input','tap',*target)
    adb('shell','input','tap',*find('Слот 1','player'))
    find('Розовый слайм','items')
    adb('shell','input','keyevent','4')
    adb('shell','input','tap',*find('Карта','tabs'))
    adb('shell','input','tap',*find('Места','map'))
    adb('shell','input','tap',*find('Позиция игрока из тестового мира','places'))
    adb('shell','input','tap',*find('Телепорт','home'))
    find('Переместиться','confirmation')
    adb('shell','input','keyevent','4')
    adb('shell','input','tap',*find('Пустыня','map-again'))
    find('Метки','desert')
    print('PASS native Android launch, file import, item picker and map')
    adb('shell','input','tap',*find('Поиск на карте','lens-button'))
    adb('shell','input','tap',*find('Участки','lens'))
    find('41 шт.','lens-plots')
    adb('shell','input','keyevent','4')
    print('PASS Android map search and 41 farm plots')
    # There is also a ranch zoom button inside the atlas. Select the nav tab.
    adb('shell','input','tap',*find('Ранчо','ranch-tab',bottom=True))
    adb('shell','input','tap',*find('Статистика','statistics-tab'))
    find('Статистика ранчо','statistics')
    adb('shell','input','keyevent','4')
    print('PASS native Android ranch statistics')
    adb('shell','input','tap',*find('Моя ферма','farm'))
    adb('shell','input','tap',*find('Все типы','farm-plots'))
    adb('shell','input','tap',*find('Загон','farm-filter'))
    adb('shell','input','tap',*find('Загон №','farm-corral'))
    find('Содержимое','farm-slots')
    print('PASS native Android farm, filter, corral and storage view')
finally:
    (out/'crash.txt').write_bytes(adb('logcat','-d','-b','crash'))
