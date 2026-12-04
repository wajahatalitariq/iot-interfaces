// Attack scenes from the Sentinel cyber range (VM1_Kali_RedTeam/sentinel_chaos.py):
// the 9 TON_IoT classes fired by mode 8, plus the red-team modes that are not one of them.
// SYN flood (mode 1), nmap recon (mode 4) and hydra (mode 5) fold into ddos, scanning and password.
import ddos from './ddos.js';
import dos from './dos.js';
import scanning from './scanning.js';
import password from './password.js';
import backdoor from './backdoor.js';
import injection from './injection.js';
import mitm from './mitm.js';
import ransomware from './ransomware.js';
import xss from './xss.js';
import chiller from './chiller.js';
import pgd from './pgd.js';
import slowdrip from './slowdrip.js';
import honeynet from './honeynet.js';

export default [ddos, dos, scanning, password, backdoor, injection, mitm, ransomware, xss, chiller, pgd, slowdrip, honeynet];
