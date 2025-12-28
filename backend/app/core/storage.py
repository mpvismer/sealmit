import os
import logging
import git
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import Optional, Dict, List
from .models import ProjectState, ProjectConfig, BaseArtifact, Trace, ArtifactType, Requirement, RiskHazard, RiskCause, RiskHarm, RiskMatrixArtifact, VerificationActivity, VerificationResult, VerificationMethod, RequirementLevel, ProjectSettings

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class GitStorage:
    def __init__(self, project_path: str):
        """Initialize Git storage for a project."""
        self.project_path = project_path
        self.artifacts_path = os.path.join(project_path, "artifacts")
        try:
            os.makedirs(self.artifacts_path, exist_ok=True)
            print(f"DEBUG: Initializing repo at {project_path}")
            self.repo = self._init_repo()
            print(f"DEBUG: Initialized repo at {project_path}")
            logger.info(f"Initialized GitStorage for project at {project_path}")
        except Exception as e:
            logger.error(f"Failed to initialize GitStorage at {project_path}: {str(e)}")
            raise

    def _init_repo(self) -> git.Repo:
        """Initialize or open Git repository."""
        try:
            if not os.path.exists(os.path.join(self.project_path, ".git")):
                logger.info(f"Creating new Git repository at {self.project_path}")
                repo = git.Repo.init(self.project_path)
                # Create initial commit
                readme_path = os.path.join(self.project_path, "README.md")
                with open(readme_path, "w") as f:
                    f.write("# Engineering Project")
                repo.index.add([readme_path])
                repo.index.commit("Initial commit")
                logger.info("Created initial Git commit")
                return repo
            else:
                logger.info(f"Opening existing Git repository at {self.project_path}")
                return git.Repo(self.project_path)
        except Exception as e:
            logger.error(f"Failed to initialize Git repository: {str(e)}")
            raise

    def close(self):
        """Close the Git repository object."""
        if hasattr(self, 'repo') and self.repo:
            self.repo.close()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()

    def save_draft(self, state: ProjectState):
        """Save project state to XML files without committing."""
        try:
            logger.info(f"Saving draft for project at {self.project_path}")
            
            # Save Project Config
            config_root = ET.Element("ProjectConfig")
            ET.SubElement(config_root, "Name").text = state.config.name
            
            # Save Levels (formerly Groupings)
            levels_elem = ET.SubElement(config_root, "Levels")
            for lvl in state.config.levels:
                lvl_elem = ET.SubElement(levels_elem, "Level")
                ET.SubElement(lvl_elem, "ID").text = lvl.id
                ET.SubElement(lvl_elem, "Name").text = lvl.name
                ET.SubElement(lvl_elem, "Description").text = lvl.description
                if lvl.parent_id:
                    ET.SubElement(lvl_elem, "ParentID").text = lvl.parent_id
            
            # Save Settings
            settings_elem = ET.SubElement(config_root, "Settings")
            ET.SubElement(settings_elem, "EnforceSingleParent").text = str(state.config.settings.enforce_single_parent)
            ET.SubElement(settings_elem, "EnforceSingleParent").text = str(state.config.settings.enforce_single_parent)
            ET.SubElement(settings_elem, "PreventOrphansAtLowerLevels").text = str(state.config.settings.prevent_orphans_at_lower_levels)

            # Save Hazard Types (New)
            if state.config.hazard_types:
                haz_types_elem = ET.SubElement(config_root, "HazardTypes")
                for ht in state.config.hazard_types:
                    ET.SubElement(haz_types_elem, "Type").text = ht

            # Save Categories Config
            if state.config.categories:
                cats_config_elem = ET.SubElement(config_root, "CategoriesConfig")
                for key, cats in state.config.categories.items():
                    group_elem = ET.SubElement(cats_config_elem, "Group")
                    ET.SubElement(group_elem, "Key").text = key
                    for cat in cats:
                        ET.SubElement(group_elem, "Category").text = cat
            
            tree = ET.ElementTree(config_root)
            ET.indent(tree, space="  ", level=0)
            tree.write(os.path.join(self.project_path, "project.xml"), encoding="utf-8", xml_declaration=True)

            # Save Traces
            traces_root = ET.Element("Traces")
            
            # Identify traces covered by Risk Matrix Artifacts
            risk_edges = set()
            for art in state.artifacts.values():
                if isinstance(art, RiskMatrixArtifact):
                    if art.cause_id and art.hazard_id:
                        risk_edges.add((art.cause_id, art.hazard_id, "causes"))
                    if art.hazard_id and art.harm_id:
                        risk_edges.add((art.hazard_id, art.harm_id, "causes"))

            for trace in state.traces:
                # specific check: if this trace is implied by risk matrix, don't save it to traces.xml
                # But only if it is a 'causes' trace between the right types? 
                # Actually, checking IDs is enough if we trust the IDs are unique.
                if (trace.source_id, trace.target_id, trace.type.value) in risk_edges:
                    continue
                
                trace_elem = ET.SubElement(traces_root, "Trace")
                ET.SubElement(trace_elem, "SourceID").text = trace.source_id
                ET.SubElement(trace_elem, "TargetID").text = trace.target_id
                ET.SubElement(trace_elem, "Type").text = trace.type.value
                if trace.description:
                    ET.SubElement(trace_elem, "Description").text = trace.description
            
            tree = ET.ElementTree(traces_root)
            ET.indent(tree, space="  ", level=0)
            tree.write(os.path.join(self.project_path, "traces.xml"), encoding="utf-8", xml_declaration=True)

            # Group Artifacts
            # Create map of level name to ID
            # Not strictly needed anymore if we just assume 'name' matches 'level' field in artifact.
            # But let's keep consistent grouping logic by artifact level name.
            
            grouped_artifacts: Dict[str, List[BaseArtifact]] = {}
            for artifact in state.artifacts.values():
                key = self._get_artifact_group_key(artifact, None) # Pass None map as we rely on names
                if key not in grouped_artifacts:
                    grouped_artifacts[key] = []
                grouped_artifacts[key].append(artifact)

            # Save Artifact Groups
            # First clean up old XMLs? Or just overwrite?
            # Creating new files might leave orphans if names changed.
            # Safest to clean up specific patterns or just overwrite.
            # Assuming overwrite for now, but really we should unlink old files if we knew what they were.
            # However, logic above iterates strictly over known keys.
            
            if os.path.exists(self.artifacts_path):
                for f in os.listdir(self.artifacts_path):
                    if f.endswith(".xml"):
                        os.remove(os.path.join(self.artifacts_path, f))

            for key, artifacts in grouped_artifacts.items():
                self._save_artifact_group(key, artifacts, state.config.categories.get(key, []))
            
            logger.info(f"Successfully saved draft with {len(state.artifacts)} artifacts and {len(state.traces)} traces")
        except Exception as e:
            logger.error(f"Failed to save draft: {str(e)}")
            raise

    def _get_artifact_group_key(self, artifact: BaseArtifact, level_map: Dict[str, str] = None) -> str:
        if isinstance(artifact, Requirement):
            # Currently artifact.level stores the NAME of the level/grouping
            # or use grouping_id if level name is missing
            if artifact.grouping_id and not artifact.level:
                return f"requirement_{artifact.grouping_id}"
            return f"requirement_{artifact.level}" if artifact.level else "requirement_undefined"
        return artifact.type.value

    def _get_group_filename(self, key: str) -> str:
        # Sanitize filename
        safe_key = "".join(c for c in key if c.isalnum() or c in ('_', '-'))
        if key.startswith("requirement_"):
            # key is requirement_{name} or requirement_{id}
            suffix = safe_key.replace('requirement_', '')
            return f"requirements_{suffix}.xml"
        elif key == "risk_hazard":
            return "risk_hazards.xml"
        elif key == "risk_cause":
            return "risk_causes.xml"
        elif key == "risk_harm":
            return "risk_harms.xml"
        elif key == "risk_matrix":
            return "risk_matrix.xml"
        elif key == "verification_activity":
            return "verification_activities.xml"
        elif key == "verification_result":
            return "verification_results.xml"
        return f"{safe_key}.xml"

    def _save_artifact_group(self, key: str, artifacts: List[BaseArtifact], categories: List[str]):
        if not artifacts:
            return

        # Determine common type from the first artifact
        # (Assuming grouping logic ensures homogeneity of type, which it does)
        common_type = artifacts[0].type.value
        
        root = ET.Element("Artifacts", attrib={"type": common_type})
        
        # Save Categories Definition for this file
        if categories:
            cats_elem = ET.SubElement(root, "Categories")
            for cat in categories:
                ET.SubElement(cats_elem, "Category").text = cat

        for artifact in artifacts:
            art_elem = ET.SubElement(root, "Artifact")
            ET.SubElement(art_elem, "ID").text = artifact.id
            # Type is now on root, saving redundant Type tag
            ET.SubElement(art_elem, "Title").text = artifact.title
            if artifact.description:
                ET.SubElement(art_elem, "Description").text = artifact.description
            if artifact.category:
                ET.SubElement(art_elem, "Category").text = artifact.category
            
            # Type specific fields
            if isinstance(artifact, Requirement):
                if artifact.level:
                    ET.SubElement(art_elem, "Level").text = artifact.level
                if artifact.grouping_id:
                    ET.SubElement(art_elem, "GroupingID").text = artifact.grouping_id
                
                if artifact.parent_ids:
                    parent_ids_elem = ET.SubElement(art_elem, "ParentIDs")
                    for parent_id in artifact.parent_ids:
                        ET.SubElement(parent_ids_elem, "ParentID").text = parent_id
                elif artifact.parent_id:
                    ET.SubElement(art_elem, "ParentID").text = artifact.parent_id
                if artifact.justification:
                    ET.SubElement(art_elem, "Justification").text = artifact.justification
            elif isinstance(artifact, RiskHazard):
                if artifact.severity:
                    ET.SubElement(art_elem, "Severity").text = artifact.severity
                if artifact.hazard_type:
                    ET.SubElement(art_elem, "HazardType").text = artifact.hazard_type
            elif isinstance(artifact, RiskCause):
                if artifact.probability:
                    ET.SubElement(art_elem, "Probability").text = artifact.probability
            elif isinstance(artifact, RiskHarm):
                if artifact.severity:
                    ET.SubElement(art_elem, "Severity").text = artifact.severity
                if artifact.clinical_rationale:
                    ET.SubElement(art_elem, "ClinicalRationale").text = artifact.clinical_rationale
            elif isinstance(artifact, RiskMatrixArtifact):
                ET.SubElement(art_elem, "CauseID").text = artifact.cause_id
                if artifact.hazard_id:
                    ET.SubElement(art_elem, "HazardID").text = artifact.hazard_id
                if artifact.harm_id:
                    ET.SubElement(art_elem, "HarmID").text = artifact.harm_id
            elif isinstance(artifact, VerificationActivity):
                ET.SubElement(art_elem, "Method").text = artifact.method.value
                if artifact.procedure:
                    ET.SubElement(art_elem, "Procedure").text = artifact.procedure
                if artifact.setup:
                    ET.SubElement(art_elem, "Setup").text = artifact.setup
                if artifact.configuration:
                    ET.SubElement(art_elem, "Configuration").text = artifact.configuration
            elif isinstance(artifact, VerificationResult):
                ET.SubElement(art_elem, "Verdict").text = artifact.verdict
                if artifact.evidence:
                    ET.SubElement(art_elem, "Evidence").text = artifact.evidence
                if artifact.executed_by:
                    ET.SubElement(art_elem, "ExecutedBy").text = artifact.executed_by
                if artifact.executed_at:
                    ET.SubElement(art_elem, "ExecutedAt").text = artifact.executed_at.isoformat()

        tree = ET.ElementTree(root)
        ET.indent(tree, space="  ", level=0)
        filename = self._get_group_filename(key)
        tree.write(os.path.join(self.artifacts_path, filename), encoding="utf-8", xml_declaration=True)

    def load_project(self) -> ProjectState:
        """Load project state from XML files."""
        try:
            logger.info(f"Loading project from {self.project_path}")
            
            # Load Config
            config_path = os.path.join(self.project_path, "project.xml")
            if not os.path.exists(config_path):
                logger.warning("Project config not found, returning default state")
                return ProjectState(
                    config=ProjectConfig(name="New Project"),
                    artifacts={},
                    traces=[]
                )
            
            tree = ET.parse(config_path)
            root = tree.getroot()
            name = root.find("Name").text
            
            # Load levels
            levels = []
            levels_elem = root.find("Levels")
            
            # Fallback for legacy Groupings
            groupings_elem = root.find("Groupings")
            
            if levels_elem is not None:
                # Modern structure
                for lvl_elem in levels_elem.findall("Level"):
                    name_elem = lvl_elem.find("Name")
                    id_elem = lvl_elem.find("ID")
                    desc_elem = lvl_elem.find("Description")
                    parent_id_elem = lvl_elem.find("ParentID")
                    
                    levels.append(RequirementLevel(
                        id=id_elem.text if id_elem is not None else f"lvl_{name_elem.text.lower()}",
                        name=name_elem.text,
                        description=(desc_elem.text or "") if desc_elem is not None else "",
                        parent_id=parent_id_elem.text if parent_id_elem is not None else None
                    ))
            elif groupings_elem is not None:
                # Legacy structure - migrate on load
                idx = 0
                prev_id = None
                for group_elem in groupings_elem.findall("Grouping"):
                    name_elem = group_elem.find("Name")
                    current_id = f"lvl_{idx}"
                    if name_elem is not None:
                        desc_elem = group_elem.find("Description")
                        # Guess hierarchy: sequential? or all top level?
                        # Let's assume sequential for legacy "levels" which implied 1,2,3
                        parent_id = prev_id # Chain them
                        
                        levels.append(RequirementLevel(
                            id=current_id,
                            name=name_elem.text,
                            description=(desc_elem.text or "") if desc_elem is not None else "",
                            parent_id=parent_id
                        ))
                    prev_id = current_id
                    idx += 1
            else:
                 # Check for even older legacy <Levels><Level>String</Level>
                legacy_simple_levels = root.find("Levels") # Name clash, need to check structure
                # unlikely given explicit 'Levels' check above would catch it if it existed but with different children
                # Assume fallback defaults if empty or try to parse children
                pass


            # Load settings
            settings = ProjectSettings()
            settings_elem = root.find("Settings")
            if settings_elem is not None:
                enforce_elem = settings_elem.find("EnforceSingleParent")
                if enforce_elem is not None:
                    settings.enforce_single_parent = enforce_elem.text == "True"
                prevent_elem = settings_elem.find("PreventOrphansAtLowerLevels")
                if prevent_elem is not None:
                    settings.prevent_orphans_at_lower_levels = prevent_elem.text == "True"

            # Load Categories Config
            categories = {}
            cats_config_elem = root.find("CategoriesConfig")
            if cats_config_elem is not None:
                for group_elem in cats_config_elem.findall("Group"):
                    key = group_elem.find("Key").text
                    cats = [c.text for c in group_elem.findall("Category")]
                    categories[key] = cats
            
            # Load Hazard Types
            hazard_types = ["Electrical", "Mechanical", "Chemical", "Software", "General"] # defaults
            haz_types_elem = root.find("HazardTypes")
            if haz_types_elem is not None:
                loaded_types = [t.text for t in haz_types_elem.findall("Type")]
                if loaded_types:
                    hazard_types = loaded_types

            config = ProjectConfig(name=name, levels=levels, settings=settings, categories=categories, hazard_types=hazard_types)

            # Load Traces
            traces = []
            traces_path = os.path.join(self.project_path, "traces.xml")
            if os.path.exists(traces_path):
                tree = ET.parse(traces_path)
                root = tree.getroot()
                for trace_elem in root.findall("Trace"):
                    traces.append(Trace(
                        source_id=trace_elem.find("SourceID").text,
                        target_id=trace_elem.find("TargetID").text,
                        type=trace_elem.find("Type").text,
                        description=trace_elem.find("Description").text if trace_elem.find("Description") is not None else None
                    ))

            # Load Artifacts
            artifacts = {}
            if os.path.exists(self.artifacts_path):
                for filename in os.listdir(self.artifacts_path):
                    if filename.endswith(".xml"):
                        try:
                            tree = ET.parse(os.path.join(self.artifacts_path, filename))
                            root = tree.getroot()
                            
                            # Check if it's a group file or single artifact
                            if root.tag == "Artifacts":
                                # Group file
                                # Get default type from root attribute
                                default_type = root.attrib.get("type")
                                
                                for art_elem in root.findall("Artifact"):
                                    self._parse_artifact_element(art_elem, artifacts, default_type)
                            elif root.tag == "Artifact":
                                # Single artifact (legacy)
                                self._parse_artifact_element(root, artifacts)
                        except Exception as e:
                            logger.error(f"Error loading file {filename}: {e}")


            # Synthesize Traces from RiskMatrixArtifacts
            for art in artifacts.values():
                if isinstance(art, RiskMatrixArtifact):
                    # Cause -> Hazard
                    if art.cause_id and art.hazard_id:
                        traces.append(Trace(
                            source_id=art.cause_id,
                            target_id=art.hazard_id,
                            type="causes",
                            description="Synthesized from Risk Matrix"
                        ))
                    # Hazard -> Harm
                    if art.hazard_id and art.harm_id:
                        traces.append(Trace(
                            source_id=art.hazard_id,
                            target_id=art.harm_id,
                            type="causes",
                            description="Synthesized from Risk Matrix"
                        ))

            logger.info(f"Successfully loaded project with {len(artifacts)} artifacts and {len(traces)} traces")
            return ProjectState(config=config, artifacts=artifacts, traces=traces)
        except Exception as e:
            logger.error(f"Failed to load project: {str(e)}")
            raise

    def _parse_artifact_element(self, elem: ET.Element, artifacts: Dict, default_type: str = None):
        type_elem = elem.find("Type")
        type_str = type_elem.text if type_elem is not None else default_type
        
        if not type_str:
            logger.warning(f"Artifact {elem.find('ID').text} has no type information, skipping.")
            return

        art_type = ArtifactType(type_str)
        art_id = elem.find("ID").text
        title = elem.find("Title").text
        desc = elem.find("Description").text if elem.find("Description") is not None else None
        category = elem.find("Category").text if elem.find("Category") is not None else None
        
        if art_type == ArtifactType.REQUIREMENT:
            parent_ids = []
            parent_id = None
            parent_ids_elem = elem.find("ParentIDs")
            if parent_ids_elem is not None:
                parent_ids = [p.text for p in parent_ids_elem.findall("ParentID")]
            else:
                parent_id_elem = elem.find("ParentID")
                if parent_id_elem is not None:
                    parent_id = parent_id_elem.text
                    parent_ids = [parent_id] if parent_id else []
            
            justification = None
            justification_elem = elem.find("Justification")
            if justification_elem is not None:
                justification = justification_elem.text
            
            level = elem.find("Level").text if elem.find("Level") is not None else None
            grouping_id = elem.find("GroupingID").text if elem.find("GroupingID") is not None else None

            artifacts[art_id] = Requirement(
                id=art_id, title=title, description=desc, category=category,
                level=level,
                grouping_id=grouping_id,
                parent_id=parent_id,
                parent_ids=parent_ids,
                justification=justification
            )
        elif art_type == ArtifactType.RISK_HAZARD:
            artifacts[art_id] = RiskHazard(
                id=art_id, title=title, description=desc, category=category,
                severity=elem.find("Severity").text if elem.find("Severity") is not None else None,
                hazard_type=elem.find("HazardType").text if elem.find("HazardType") is not None else None
            )
        elif art_type == ArtifactType.RISK_CAUSE:
            artifacts[art_id] = RiskCause(
                id=art_id, title=title, description=desc, category=category,
                probability=elem.find("Probability").text if elem.find("Probability") is not None else None
            )
        elif art_type == ArtifactType.RISK_HARM:
            artifacts[art_id] = RiskHarm(
                id=art_id, title=title, description=desc, category=category,
                severity=elem.find("Severity").text if elem.find("Severity") is not None else None,
                clinical_rationale=elem.find("ClinicalRationale").text if elem.find("ClinicalRationale") is not None else None
            )

        elif art_type == ArtifactType.RISK_MATRIX:
            artifacts[art_id] = RiskMatrixArtifact(
                id=art_id, title=title, description=desc, category=category,
                cause_id=elem.find("CauseID").text,
                hazard_id=elem.find("HazardID").text if elem.find("HazardID") is not None else None,
                harm_id=elem.find("HarmID").text if elem.find("HarmID") is not None else None
            )
        elif art_type == ArtifactType.VERIFICATION_ACTIVITY:
            artifacts[art_id] = VerificationActivity(
                id=art_id, title=title, description=desc, category=category,
                method=VerificationMethod(elem.find("Method").text),
                procedure=elem.find("Procedure").text if elem.find("Procedure") is not None else None,
                setup=elem.find("Setup").text if elem.find("Setup") is not None else None,
                configuration=elem.find("Configuration").text if elem.find("Configuration") is not None else None
            )
        elif art_type == ArtifactType.VERIFICATION_RESULT:
            artifacts[art_id] = VerificationResult(
                id=art_id, title=title, description=desc, category=category,
                verdict=elem.find("Verdict").text,
                evidence=elem.find("Evidence").text if elem.find("Evidence") is not None else None,
                executed_by=elem.find("ExecutedBy").text if elem.find("ExecutedBy") is not None else None,
                executed_at=datetime.fromisoformat(elem.find("ExecutedAt").text) if elem.find("ExecutedAt") is not None else datetime.now()
            )

    def commit(self, message: str):
        """Commit all changes to Git repository."""
        try:
            logger.info(f"Committing changes: {message}")
            self.repo.git.add(A=True)
            self.repo.index.commit(message)
            logger.info("Successfully committed changes")
        except Exception as e:
            logger.error(f"Failed to commit changes: {str(e)}")
            raise

    def get_history(self):
        return list(self.repo.iter_commits())

    def checkout(self, commit_hash: str):
        self.repo.git.checkout(commit_hash)
