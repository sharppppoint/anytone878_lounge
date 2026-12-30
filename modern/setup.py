from pathlib import Path
p=Path('patches/mods/ais/mod.py')
s=p.read_text()
if 'next="ais_original"' not in s:
 assert s.count('asm="bl {ais_paint}",')==1
 p.write_text(s.replace('asm="bl {ais_paint}",','asm="bl {ais_paint}", next="ais_original", stock="paint_standby",'))
src=Path('patches/modbuild.py').read_text()
a=src.index('    bp = baseline_path(model)');b=src.index('    IMG_END = BASE',a)
Path('patches/modbuild_stock.py').write_text((src[:a]+'''    assert model=="uvii"
    base=hcfg.load_fw(model)
    assert base==stock and sha(base)==hcfg.MODELS[model]["sha256"]["CDD"]
'''+src[b:]).replace('%s%s_base+','%s%s_stock+'))
