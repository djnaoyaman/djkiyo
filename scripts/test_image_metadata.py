import tempfile, unittest, json
from pathlib import Path
from image_metadata import image_record, add_verified_metadata, verified_fields
from audit_image_seo import audit

class ImageMetadataTest(unittest.TestCase):
    def test_ownership_does_not_create_rights(self):
        rec=image_record('/a.jpg','source_photo',source_name='DJ Naoyaman 提供')
        self.assertEqual(add_verified_metadata({'@type':'ImageObject','license':'fake'},rec),{'@type':'ImageObject'})
    def test_verified_only(self):
        rec={'rights':{'creator':{'status':'verified','evidence':'fixture signed statement','value':{'@type':'Person','name':'Fixture Author'}}}}
        self.assertEqual(verified_fields(rec)['creator']['name'],'Fixture Author')
        rec['rights']['creator']['evidence']=''
        with self.assertRaises(ValueError):verified_fields(rec)
    def test_invalid_license(self):
        with self.assertRaises(ValueError):verified_fields({'rights':{'license':{'status':'verified','evidence':'fixture','value':'copyright unknown'}}})
    def test_unknown_kind(self):
        with self.assertRaises(ValueError):image_record('/a.jpg','invented')
    def test_audit_rejects_unsupported_rights(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); url='https://example.org/'; img=url+'a.jpg'
            (root/'a.jpg').touch()
            (root/'index.html').write_text('<link rel="canonical" href="'+url+'"><img src="a.jpg" alt="A"><script type="application/ld+json">'+json.dumps({'@type':'ImageObject','contentUrl':img,'copyrightNotice':'unsupported'})+'</script>')
            inv=root/'inventory.json';inv.write_text(json.dumps({'images':[{'pageUrl':url,'contentUrl':img,'kind':'source_photo','rights':{}}]}))
            self.assertTrue(any('rights differ' in e for e in audit(root,url,inv)['errors']))
            (root/'index.html').write_text('<link rel="canonical" href="'+url+'"><img src="a.jpg" alt="A"><script type="application/ld+json">'+json.dumps({'@type':'ImageObject','contentUrl':img})+'</script>')
            self.assertFalse(audit(root,url,inv)['errors'])
if __name__=='__main__':unittest.main()
