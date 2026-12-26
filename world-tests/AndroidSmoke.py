"""Launch the built APK on a clean emulator and open only a temporary test file."""
import subprocess, time, re
from pathlib import Path
import xml.etree.ElementTree as ET
out=Path('android-check')
out.mkdir(exist_ok=True)
def adb(*args):
    return subprocess.check_output(['adb',*args],timeout=45)
def shot(name):
    (out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p'))
def find(name,screen):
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
        for node in tree.iter():
            if node.get('resource-id','').endswith(':id/preview_icon'):continue
            if name in (node.get('text','')+' '+node.get('content-desc','')):
                shot(screen)
                l,t,r,b=map(int,re.findall(r'\d+',node.get('bounds')))
                return str((l+r)//2),str((t+b)//2)
    shot(screen)
    raise RuntimeError('Element not visible: '+name)
app='com.srmlmobile.saveeditor.world32'
apk='app/build/outputs/apk/debug/app-debug.apk'
assert b'Success' in adb('install','-r',apk)
adb('shell','wm','size','1080x2340')
adb('shell','wm','density','420')
adb('shell','input','keyevent','82')
adb('shell','am','start','-W','-n',app+'/com.srmlmobile.saveeditor.WorldActivity')
try:
    adb('push','/tmp/mobile-template','/sdcard/Download/WorldTest.sav')
    adb('shell','am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file:///sdcard/Download/WorldTest.sav')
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
finally:
    (out/'crash.txt').write_bytes(adb('logcat','-d','-b','crash'))
