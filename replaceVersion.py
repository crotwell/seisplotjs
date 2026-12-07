#!/usr/bin/env python3

import os
from pathlib import Path
import json

with Path("package.json").open() as infile:
    npmPackage = json.load(infile)


# this will be updated to current version via npm run version
old="3.3.1-SNAPSHOT"
ver=npmPackage["version"]
print(f"Update {old} to {ver}")

replaceItems = {
  f"seisplotjs_{old}_standalone.mjs": f"seisplotjs_{ver}_standalone.mjs",
  "seisplotjs 3.2": f"seisplotjs 3.3",
  "Seisplotjs 3.2": f"Seisplotjs 3.3",
  old: ver,
}

def replaceInFile(dirpath, filename):
    # Read in the file
    filepath = Path(dirpath, filename)
    try:
        with open(filepath, 'r') as file :
            filedata = file.read()
    except:
        return

    changed = False
    # Replace the target string
    for k, v in replaceItems.items():
        if k in filedata:
            changed = True
        filedata = filedata.replace(k, v)

    # Write the file out again
    if changed:
        with open(filepath, 'w') as file:
            file.write(filedata)
            print(f"Update {dirpath}/{filename}")

stuffToChange = ['docs/tutorial/*.html', 'docs/tutorial/*.js',
                 'docs/examples', 'docs/index.html',
                 'docs/gallery/*.html','docs/api/*.html',
                 'src', 'test', 'testremotes', 'createApiDocs.sh'
                 'VERSION', 'build_hints.md', 'replaceVersion.py']
for stuff in stuffToChange:
    for toppath in Path('.').glob(stuff):
        if toppath.is_dir():
            for dirpath, dirs, files in os.walk(toppath):
                for filename in files:
                    if (filename.endswith('.html') or filename.endswith('.ts') or filename.endswith('.js')):
                        print(f"{dirpath}/{filename}")
                        replaceInFile(dirpath, filename)
        else:
            print(f"{toppath}")
            replaceInFile(".", toppath)
