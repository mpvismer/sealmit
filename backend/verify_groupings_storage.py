import os
import shutil
import xml.etree.ElementTree as ET
from models import ProjectConfig, ProjectState, RequirementGrouping
from storage import GitStorage

TEST_DIR = "c:/projects/sealmit/projects_data/TestGroupingsVerify"

def setup():
    if os.path.exists(TEST_DIR):
        try:
            # Simple cleanup, might fail if git processes hold locks, but usually fine for test
            shutil.rmtree(TEST_DIR, ignore_errors=True)
        except:
            pass
    os.makedirs(TEST_DIR, exist_ok=True)

def test_legacy_loading():
    print("Testing Legacy Load...")
    # Create a legacy project.xml
    root = ET.Element("ProjectConfig")
    ET.SubElement(root, "Name").text = "LegacyProject"
    levels = ET.SubElement(root, "Levels")
    
    l1 = ET.SubElement(levels, "Level")
    ET.SubElement(l1, "Name").text = "Legacy1"
    
    l2 = ET.SubElement(levels, "Level")
    ET.SubElement(l2, "Name").text = "Legacy2"
    
    l3 = ET.SubElement(levels, "Level") # Simple string style check if needed, but our code handled complex
    ET.SubElement(l3, "Name").text = "Legacy3"

    tree = ET.ElementTree(root)
    xml_path = os.path.join(TEST_DIR, "project.xml")
    tree.write(xml_path)

    # Load using GitStorage
    # We mock .git init or just ignore it if storage handles init (it does)
    storage = GitStorage(TEST_DIR)
    state = storage.load_project()
    
    # Verify migration
    groupings = state.config.groupings
    assert len(groupings) == 3
    assert groupings[0].name == "Legacy1"
    assert groupings[0].level == 1
    assert groupings[1].name == "Legacy2"
    assert groupings[1].level == 2
    
    print("Legacy Load OK!")
    return storage, state

def test_save_new_format(storage, state):
    print("Testing Save New Format...")
    # Add a new grouping
    state.config.groupings.append(RequirementGrouping(name="NewG", level=4))
    
    storage.save_draft(state)
    
    # Read raw XML
    tree = ET.parse(os.path.join(TEST_DIR, "project.xml"))
    root = tree.getroot()
    
    # Should have Groupings tag
    groupings = root.find("Groupings")
    assert groupings is not None
    assert root.find("Levels") is None # Should ideally not save Levels anymore?
    
    gs = groupings.findall("Grouping")
    assert len(gs) == 4
    assert gs[3].find("Name").text == "NewG"
    assert gs[3].find("Level").text == "4"
    
    print("Save New Format OK!")

def run():
    try:
        setup()
        storage, state = test_legacy_loading()
        test_save_new_format(storage, state)
        storage.close()
        print("ALL VERIFICATIONS PASSED")
    except Exception as e:
        print(f"VERIFICATION FAILED: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    run()
