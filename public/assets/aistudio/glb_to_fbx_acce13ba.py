# Run: blender --background --python glb_to_fbx.py
import bpy, os
here = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(here, "chaos_hero.glb"))
bpy.ops.export_scene.fbx(filepath=os.path.join(here, "chaos_hero.fbx"),
                         add_leaf_bones=False, bake_anim=True,
                         path_mode="COPY", embed_textures=True)
