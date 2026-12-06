# Writes each top-level SketchUp entity's tag and bounding-box centre to models-src/tags.json.
# SimLab's glTF export drops tags, so optimize-model.mjs uses this to group meshes for the cutaway.
# Run: SketchUp.exe -RubyStartup scripts/dump-tags.rb "models-src/3D Model.skp"
require 'json'
UI.start_timer(8, false) do
  model = Sketchup.active_model
  out = File.join(File.dirname(model.path), 'tags.json')
  items = model.entities.grep(Sketchup::Drawingelement).filter_map do |e|
    next unless e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
    name = e.name.empty? && e.respond_to?(:definition) && e.is_a?(Sketchup::ComponentInstance) ? e.definition.name : e.name
    c = e.bounds.center
    { name: name, tag: e.layer.name, center_m: [c.x.to_m, c.y.to_m, c.z.to_m].map { |v| v.round(3) } }
  end
  File.write(out, JSON.pretty_generate(items))
  Sketchup.quit
end
