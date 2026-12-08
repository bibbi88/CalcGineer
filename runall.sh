cd $(cd "$(dirname "$0")" && pwd)
for t in test_modules.py test_v155.py test.py test_typeset.py test_keys.py test_layouts.py test_robust.py test_export.py test_text.py test_offline.py test_moves.py test_storage.py test_hover.py test_paste.py test_notemath.py test_data_link.py test_gears.py test_v157.py test_machine.py test_boxes.py test_scrolljump.py test_greeknote.py test_loneunit.py test_server.py test_libfile.py test_units.py; do
  echo "== $t"; timeout 900 python3 $t > ./test-out/out_$t.txt 2>&1; echo "exit $?"; grep -E "^FAIL|ALL PASSED|FAILED" ./test-out/out_$t.txt | head -8
done
echo DONE
