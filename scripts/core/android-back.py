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

def find(label, contains=False):
    nodes = []
    for _ in range(14 if contains else 6):
        time.sleep(.5)
        if 'dumped' not in shell('uiautomator','dump','/sdcard/view.xml'):
            continue
        tree = [n.attrib for n in ET.fromstring(shell('cat','/sdcard/view.xml')).iter('node')]
        # Allow a slow emulator launcher to finish booting. Never dismiss an app failure.
        if any('Pixel Launcher' in n['text'] and 'responding' in n['text'] for n in tree):
            wait = next((n for n in tree if n['text']=='Wait'),None)
            if wait:
                x,y,x2,y2 = map(int,re.findall(r'\d+',wait['bounds']))
                shell('input','tap',str((x+x2)//2),str((y+y2)//2))
                continue
        nodes = [n for n in tree if n['package']=='ai.fold.studio']
        for node in nodes:
            if label in (node['content-desc'],node['text']) or (contains and label in node['text']):
                return node
    print([(n['text'],n['content-desc']) for n in nodes][:50])
    raise AssertionError('Missing '+label)

def tap(label):
    node = find(label)
    x,y,x2,y2 = map(int,re.findall(r'\d+',node['bounds']))
    shell('input','tap',str((x+x2)//2),str((y+y2)//2))

def back():
    shell('input','keyevent','KEYCODE_BACK')

def replace_request(text):
    tap('Edit request')
    time.sleep(1)
    shell('input','keyevent','KEYCODE_MOVE_END')
    shell('input','keyevent',*(['KEYCODE_DEL']*25))
    shell('input','text',text.replace(' ','%s'))
    tap('Send message')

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
    # WebView exposes starter labels even when the empty textarea has no label in UIAutomator.
    tap('What is Python?')
    time.sleep(1)
    tap('Send message')
    find('Edit request')
    time.sleep(1)
    shell('am','force-stop','ai.fold.studio')
    print(shell('am','start','-W','-n','ai.fold.studio/.MainActivity'))
    find('Edit request')
    tap('Chat history')
    find('Options for What is Python?')
    screen('history')
    back()
    find('Choose or install a model')
    print('Saved Fold Core conversation survived Android force-stop and relaunch')
    # Use the release build with its real HTTPS transport before switching to airplane mode.
    replace_request('Pm of India')
    live=find('is the current Prime Minister of India.', contains=True)
    find('Refresh')
    screen('live-answer')
    print('In-chat network lookup returned',live['text'])
    # A country-only follow-up should look up a different office, even after
    # force-stop. Use a live response and check the role without pinning a name.
    shell('am','force-stop','ai.fold.studio')
    print(shell('am','start','-W','-n','ai.fold.studio/.MainActivity'))
    find('Edit request')
    replace_request('What about usa')
    follow=find('is the current President of the United States.', contains=True)
    find('The United States has no prime minister.', contains=True)
    screen('country-follow-up')
    print('USA follow-up after restart returned',follow['text'])
    # Only the throwaway CI emulator is put offline. Use a fresh prompt for each case.
    shell('cmd','connectivity','airplane-mode','enable')
    shell('svc','wifi','disable')
    shell('svc','data','disable')
    time.sleep(3)
    replace_request('What about UK')
    find('Prime Minister of the United Kingdom', contains=True)
    find('Internet settings')
    screen('offline-follow-up')
    print('Offline UK follow-up asks for network access')
    replace_request('Today date')
    find('Device clock')
    screen('clock')
    replace_request('Current pm of India')
    find('Internet settings')
    find('Try again')
    screen('live-offline')
    print('Device clock and offline search controls passed in the Android WebView')
except Exception:
    screen('failure')
    raise
