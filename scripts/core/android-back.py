"""Exercise real Android Back events through the installed Studio WebView."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

def shell(*args):
    return subprocess.check_output(['adb', 'shell', *args], text=True, timeout=25)

def screen(name):
    Path('screens').mkdir(exist_ok=True)
    Path('screens', name+'.png').write_bytes(subprocess.check_output(['adb','exec-out','screencap','-p']))

def find(label):
    nodes = []
    for _ in range(6):
        time.sleep(.5)
        if 'dumped' not in shell('uiautomator','dump','/sdcard/view.xml'):
            continue
        nodes = [n.attrib for n in ET.fromstring(shell('cat','/sdcard/view.xml')).iter('node')
                 if n.get('package') == 'ai.fold.studio']
        for node in nodes:
            if label in (node['content-desc'],node['text']):
                return node
    print([(n['text'],n['content-desc']) for n in nodes][:50])
    raise AssertionError('Missing '+label)

def tap(label):
    node = find(label)
    x,y,x2,y2 = map(int,re.findall(r'\d+',node['bounds']))
    shell('input','tap',str((x+x2)//2),str((y+y2)//2))

def back():
    shell('input','keyevent','KEYCODE_BACK')

try:
    print(shell('am','start','-W','-n','ai.fold.studio/.MainActivity'))
    find('Open navigation')
    screen('home')
    tap('Open navigation')
    tap('Training')
    find('Run +20')
    screen('training')
    back()
    find('Choose or install a model')
    screen('returned')
    print('Physical Back reached Chat from Training')
    tap('Choose or install a model')
    find('Open Training')
    find('Install Fold 2B')
    screen('models')
    print('Upgraded Android app lists Fold 2B')
    back()
    tap('Open navigation')
    find('Training')
    back()
    find('Choose or install a model')
    print('Physical Back dismissed model picker and drawer')
    tap('Message input')
    shell('input','text','Hi')
    tap('Send message')
    find('Edit request')
    time.sleep(1)
    shell('am','force-stop','ai.fold.studio')
    print(shell('am','start','-W','-n','ai.fold.studio/.MainActivity'))
    find('Edit request')
    tap('Chat history')
    find('Options for Hi')
    screen('history')
    back()
    find('Choose or install a model')
    print('Saved Fold Core conversation survived Android force-stop and relaunch')
except Exception:
    screen('failure')
    raise
