import os
import logging
import git
import json
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import Optional, Dict, List, Any
from .models import ProjectState, ProjectConfig, GenericArtifact, Trace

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
            self.repo = self._init_repo()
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
                readme_path = os.path.join(self.project_path, "README.md")
                with open(readme_path, "w") as f:
                    f.write("# Engineering Project\n\nManaged by SEALMit.")
                repo.index.add([readme_path])
                repo.index.commit("Initial commit")
                return repo
            else:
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
        """Save project state to files without committing."""
        try:
            logger.info(f"Saving draft for project at {self.project_path}")
            
            # Save Project Config as JSON
            config_path = os.path.join(self.project_path, "project.json")
            with open(config_path, 'w') as f:
                f.write(state.config.model_dump_json(indent=2))

            # Save Traces (JSON for consistency now, or XML?)
            # Usage says XML for artifacts, but JSON Config is nicer.
            # Let's stick to XML for Traces/Artifacts as per requirements "XML files".
            
            traces_root = ET.Element("Traces")
            for trace in state.traces:
                trace_elem = ET.SubElement(traces_root, "Trace")
                ET.SubElement(trace_elem, "SourceID").text = trace.source_id
                ET.SubElement(trace_elem, "TargetID").text = trace.target_id
                ET.SubElement(trace_elem, "Type").text = trace.type
                if trace.description:
                    ET.SubElement(trace_elem, "Description").text = trace.description
            
            tree = ET.ElementTree(traces_root)
            ET.indent(tree, space="  ", level=0)
            tree.write(os.path.join(self.project_path, "traces.xml"), encoding="utf-8", xml_declaration=True)

            # Group Artifacts by Type
            grouped_artifacts: Dict[str, List[GenericArtifact]] = {}
            for artifact in state.artifacts.values():
                key = artifact.type
                if key not in grouped_artifacts:
                    grouped_artifacts[key] = []
                grouped_artifacts[key].append(artifact)

            # Clear old artifacts (safest for generic approach)
            if os.path.exists(self.artifacts_path):
                for f in os.listdir(self.artifacts_path):
                    if f.endswith(".xml"):
                        os.remove(os.path.join(self.artifacts_path, f))

            for key, artifacts in grouped_artifacts.items():
                self._save_artifact_group(key, artifacts)
            
            logger.info(f"Successfully saved draft with {len(state.artifacts)} artifacts and {len(state.traces)} traces")
        except Exception as e:
            logger.error(f"Failed to save draft: {str(e)}")
            raise

    def _save_artifact_group(self, key: str, artifacts: List[GenericArtifact]):
        if not artifacts:
            return

        # Sanitize filename
        safe_key = "".join(c for c in key if c.isalnum() or c in ('_', '-'))
        filename = f"{safe_key}.xml"
        
        root = ET.Element("Artifacts", attrib={"type": key})
        
        for artifact in artifacts:
            art_elem = ET.SubElement(root, "Artifact")
            ET.SubElement(art_elem, "ID").text = artifact.id
            ET.SubElement(art_elem, "Title").text = artifact.title
            if artifact.description:
                ET.SubElement(art_elem, "Description").text = artifact.description
            
            # Save Generic Attributes
            for attr_key, attr_val in artifact.attributes.items():
                if attr_val is None:
                    continue
                # Handle lists (like parent_ids)
                if isinstance(attr_val, list):
                    list_elem = ET.SubElement(art_elem, attr_key) # e.g. <parent_ids>
                    # Heuristic: singularize item name? No, too Magic.
                    # Just use "Item" tags
                    for item in attr_val:
                        ET.SubElement(list_elem, "Item").text = str(item)
                else:
                    ET.SubElement(art_elem, attr_key).text = str(attr_val)
        
        tree = ET.ElementTree(root)
        ET.indent(tree, space="  ", level=0)
        tree.write(os.path.join(self.artifacts_path, filename), encoding="utf-8", xml_declaration=True)

    def load_project(self) -> ProjectState:
        """Load project state."""
        try:
            logger.info(f"Loading project from {self.project_path}")
            
            # Load Config
            config_path = os.path.join(self.project_path, "project.json")
            if not os.path.exists(config_path):
                # Fallback to XML? Or just error/default?
                # We are doing a major rework. Let's assume new projects or migrated ones have JSON.
                # If XML exists, we could implement a migrator, but for now let's return default.
                logger.warning("Project config (project.json) not found, returning default empty state")
                return ProjectState(
                    config=ProjectConfig(name="New Project"),
                    artifacts={},
                    traces=[]
                )
            
            with open(config_path, 'r') as f:
                config_data = json.load(f)
                config = ProjectConfig(**config_data)

            # Load Traces
            traces = []
            traces_path = os.path.join(self.project_path, "traces.xml")
            if os.path.exists(traces_path):
                try:
                    tree = ET.parse(traces_path)
                    root = tree.getroot()
                    for trace_elem in root.findall("Trace"):
                         traces.append(Trace(
                            source_id=trace_elem.find("SourceID").text,
                            target_id=trace_elem.find("TargetID").text,
                            type=trace_elem.find("Type").text,
                            description=trace_elem.find("Description").text if trace_elem.find("Description") is not None else None
                        ))
                except Exception as e:
                    logger.error(f"Error loading traces: {e}")

            # Load Artifacts
            artifacts = {}
            if os.path.exists(self.artifacts_path):
                for filename in os.listdir(self.artifacts_path):
                    if filename.endswith(".xml"):
                        try:
                            tree = ET.parse(os.path.join(self.artifacts_path, filename))
                            root = tree.getroot()
                            default_type = root.attrib.get("type", "unknown")
                            
                            for art_elem in root.findall("Artifact"):
                                self._parse_artifact_element(art_elem, artifacts, default_type)
                        except Exception as e:
                            logger.error(f"Error loading file {filename}: {e}")

            return ProjectState(config=config, artifacts=artifacts, traces=traces)

        except Exception as e:
            logger.error(f"Failed to load project: {str(e)}")
            raise

    def _parse_artifact_element(self, elem: ET.Element, artifacts: Dict, default_type: str = None):
        art_id = elem.find("ID").text
        title = elem.find("Title").text
        desc = elem.find("Description").text if elem.find("Description") is not None else None
        
        # Everything else is an attribute
        attributes = {}
        for child in elem:
            if child.tag in ["ID", "Title", "Description"]:
                continue
            
            # Check for list (Items)
            items = list(child.findall("Item"))
            if items:
                attributes[child.tag] = [item.text for item in items]
            else:
                attributes[child.tag] = child.text

        artifacts[art_id] = GenericArtifact(
            id=art_id,
            type=default_type,
            title=title,
            description=desc,
            attributes=attributes
        )
        
    def commit(self, message: str):
        try:
            logger.info(f"Committing changes: {message}")
            self.repo.git.add(A=True)
            self.repo.index.commit(message)
        except Exception as e:
            logger.error(f"Failed to commit changes: {str(e)}")
            raise

    def get_history(self):
        return list(self.repo.iter_commits())

    def checkout(self, commit_hash: str):
        self.repo.git.checkout(commit_hash)
