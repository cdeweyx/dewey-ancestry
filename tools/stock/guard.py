"""Keeps the family's details out of anything that gets printed.

`say` only accepts numbers, words written in this code (Label) and places that matched a public
list (Place). Any other text from the tree raises an error, and errors print a line number, never
their message.
"""
import os
import sys


class Label(str):
    """A word written in our own code, never read from the tree."""


class Place(str):
    """A place name copied from the public gazetteer, never from the tree."""


def say(template, *values, **named):
    for v in (*values, *named.values()):
        if v is not None and type(v) not in (int, float, bool, Label, Place):
            raise TypeError('refused to print text that came from the tree')
    print(template.format(*values, **named))


def quiet_errors():
    def hook(kind, err, tb):
        spots = []
        while tb:
            spots.append(f'{os.path.basename(tb.tb_frame.f_code.co_filename)}:{tb.tb_lineno}')
            tb = tb.tb_next
        print(f'Stopped: {kind.__name__} at {" > ".join(spots[-4:])} (message hidden)', file=sys.stderr)
    sys.excepthook = hook
