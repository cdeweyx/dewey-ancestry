#!/usr/bin/env python3
"""Takes stock of the family tree on this Mac. See README.md."""
import sys

import guard

if __name__ == '__main__':
    guard.quiet_errors()
    cmd, *rest = sys.argv[1:] or ['help']
    if cmd == 'copy':
        import copytree
        copytree.copy(*rest)
    elif cmd == 'places-list':
        import gazetteer
        gazetteer.build(*rest)
    elif cmd == 'report':
        import report
        report.run(*rest)
    elif cmd == 'me':
        import home
        home.pick(*rest)
    else:
        print('stock.py copy <file.rmtree> | places-list | report <folder or file> | me <folder>')
