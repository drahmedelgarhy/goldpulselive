#!/usr/bin/env ruby
# Idempotent Xcode project configurator for GoldPulse Live iOS.
# - Adds Swift files in ios/App/App/Native/ to the App target
# - Optionally creates & embeds the GoldPulseWidgets WidgetKit extension when INCLUDE_WIDGET=1
# - Updates App.entitlements with App Group, Push, and Sign in with Apple when INCLUDE_CAPABILITIES=1
#
# Run from repo root after `npx cap sync ios`:
#   ruby scripts/ios/configure_native.rb

require 'xcodeproj'
require 'fileutils'

project_path = 'ios/App/App.xcodeproj'
abort("Missing #{project_path}") unless File.exist?(project_path)

project = Xcodeproj::Project.open(project_path)
app_target = project.targets.find { |t| t.name == 'App' }
abort('Missing App target') unless app_target

app_group = project.main_group.find_subpath('App', true)
native_group = app_group.find_subpath('Native', true)
native_group.set_source_tree('<group>')
native_group.set_path('Native')

# 1. Add all Swift files from ios/App/App/Native/ to App target (idempotent)
native_dir = 'ios/App/App/Native'
if Dir.exist?(native_dir)
  Dir.glob(File.join(native_dir, '*.swift')).sort.each do |swift_path|
    filename = File.basename(swift_path)
    existing_ref = native_group.files.find { |f| f.path == filename }
    file_ref = existing_ref || native_group.new_file(filename)
    already_in_build = app_target.source_build_phase.files_references.any? { |r| r.path == filename }
    unless already_in_build
      app_target.add_file_references([file_ref])
      puts "[configure_native] Added #{filename} to App target"
    end
  end
end

# 2. Ensure App.entitlements is referenced by App target build settings
app_ent_path = 'App/App.entitlements'
app_target.build_configurations.each do |cfg|
  cfg.build_settings['CODE_SIGN_ENTITLEMENTS'] = app_ent_path
  cfg.build_settings['SWIFT_VERSION'] ||= '5.0'
end

# 2b. Ensure App/PrivacyInfo.xcprivacy is included in App target resources (idempotent)
app_privacy_path = 'ios/App/App/PrivacyInfo.xcprivacy'
if File.exist?(app_privacy_path)
  priv_ref = app_group.files.find { |f| f.path == 'PrivacyInfo.xcprivacy' } || app_group.new_file('PrivacyInfo.xcprivacy')
  unless app_target.resources_build_phase.files_references.any? { |r| r.path == 'PrivacyInfo.xcprivacy' }
    app_target.resources_build_phase.add_file_reference(priv_ref, true)
    puts '[configure_native] Added PrivacyInfo.xcprivacy to App resources'
  end
end

# 3. Optional capabilities in App.entitlements (Phase 3)
if ENV['INCLUDE_CAPABILITIES'] == '1'
  ent_file = 'ios/App/App/App.entitlements'
  plist = Xcodeproj::Plist.read_from_path(ent_file)
  plist['com.apple.developer.applesignin'] = ['Default']
  plist['aps-environment'] = 'production'
  groups = Array(plist['com.apple.security.application-groups'])
  groups << 'group.com.goldpulselive.live' unless groups.include?('group.com.goldpulselive.live')
  plist['com.apple.security.application-groups'] = groups
  Xcodeproj::Plist.write_to_path(plist, ent_file)
  puts '[configure_native] Updated App.entitlements (SIWA, APNs, App Group)'
end

# 4. Optional WidgetKit Extension target (Phase 3)
if ENV['INCLUDE_WIDGET'] == '1'
  widget_name = 'GoldPulseWidgets'
  widget_dir = 'ios/App/GoldPulseWidgets'
  abort("Missing #{widget_dir}") unless Dir.exist?(widget_dir)

  widget_target = project.targets.find { |t| t.name == widget_name }
  unless widget_target
    widget_target = project.new_target(:app_extension, widget_name, :ios, '16.0')
    puts "[configure_native] Created target #{widget_name}"
  end

  widget_group = project.main_group.find_subpath(widget_name, true)
  widget_group.set_source_tree('<group>')
  widget_group.set_path(widget_name)

  Dir.glob(File.join(widget_dir, '*.swift')).sort.each do |swift_path|
    filename = File.basename(swift_path)
    existing_ref = widget_group.files.find { |f| f.path == filename }
    file_ref = existing_ref || widget_group.new_file(filename)
    already = widget_target.source_build_phase.files_references.any? { |r| r.path == filename }
    widget_target.add_file_references([file_ref]) unless already
  end

  info_ref = widget_group.files.find { |f| f.path == 'Info.plist' } || widget_group.new_file('Info.plist')
  ent_ref = widget_group.files.find { |f| f.path == 'GoldPulseWidgets.entitlements' } || widget_group.new_file('GoldPulseWidgets.entitlements')

  widget_privacy_path = File.join(widget_dir, 'PrivacyInfo.xcprivacy')
  if File.exist?(widget_privacy_path)
    w_priv_ref = widget_group.files.find { |f| f.path == 'PrivacyInfo.xcprivacy' } || widget_group.new_file('PrivacyInfo.xcprivacy')
    unless widget_target.resources_build_phase.files_references.any? { |r| r.path == 'PrivacyInfo.xcprivacy' }
      widget_target.resources_build_phase.add_file_reference(w_priv_ref, true)
      puts '[configure_native] Added PrivacyInfo.xcprivacy to GoldPulseWidgets resources'
    end
  end

  # Ensure SwiftUI + WidgetKit frameworks linked
  widget_target.frameworks_build_phase.clear
  ['WidgetKit', 'SwiftUI'].each do |fw|
    fw_ref = project.frameworks_group.files.find { |f| f.path == "System/Library/Frameworks/#{fw}.framework" }
    fw_ref ||= project.frameworks_group.new_reference("System/Library/Frameworks/#{fw}.framework")
    fw_ref.source_tree = 'SDKROOT'
    widget_target.frameworks_build_phase.add_file_reference(fw_ref, true)
  end

  team_id = ENV['APPLE_TEAM_ID'] || '3WY9H6TDR5'
  widget_target.build_configurations.each do |cfg|
    cfg.build_settings['PRODUCT_NAME'] = widget_name
    cfg.build_settings['WRAPPER_EXTENSION'] = 'appex'
    cfg.build_settings['PRODUCT_BUNDLE_IDENTIFIER'] = 'com.goldpulselive.live.widgets'
    cfg.build_settings['INFOPLIST_FILE'] = "#{widget_name}/Info.plist"
    cfg.build_settings['CODE_SIGN_ENTITLEMENTS'] = "#{widget_name}/GoldPulseWidgets.entitlements"
    cfg.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '16.0'
    cfg.build_settings['SWIFT_VERSION'] = '5.0'
    cfg.build_settings['TARGETED_DEVICE_FAMILY'] = '1,2'
    cfg.build_settings['SKIP_INSTALL'] = 'YES'
    cfg.build_settings['GENERATE_INFOPLIST_FILE'] = 'NO'
    cfg.build_settings['DEVELOPMENT_TEAM'] = team_id
    cfg.build_settings['CURRENT_PROJECT_VERSION'] = ENV['BUILD_NUM'] || '3'
    cfg.build_settings['MARKETING_VERSION'] = '1.0'
    cfg.build_settings['APPLICATION_EXTENSION_API_ONLY'] = 'YES'
    cfg.build_settings['LD_RUNPATH_SEARCH_PATHS'] = '$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks'
    if ENV['USE_AUTO_SIGNING'] == '1'
      cfg.build_settings['CODE_SIGN_STYLE'] = 'Automatic'
    end
  end

  if widget_target.product_reference
    widget_target.product_reference.name = "#{widget_name}.appex"
    widget_target.product_reference.path = "#{widget_name}.appex"
  end

  # Ensure App embeds GoldPulseWidgets.appex
  embed_phase = app_target.copy_files_build_phases.find { |p| p.name == 'Embed App Extensions' || p.dst_subfolder_spec == '13' }
  unless embed_phase
    embed_phase = app_target.new_copy_files_build_phase('Embed App Extensions')
    embed_phase.dst_subfolder_spec = '13'
  end
  appex_ref = widget_target.product_reference
  unless embed_phase.files_references.include?(appex_ref)
    bf = embed_phase.add_file_reference(appex_ref, true)
    bf.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
    puts '[configure_native] Embedded GoldPulseWidgets.appex into App target'
  end

  # Dependency
  unless app_target.dependencies.any? { |d| d.target == widget_target }
    app_target.add_dependency(widget_target)
  end
  _ = info_ref
  _ = ent_ref
end

# 5. Optional Google reversed client ID URL scheme from GoogleService-Info.plist
plist_path = 'ios/App/App/GoogleService-Info.plist'
info_path = 'ios/App/App/Info.plist'
if File.exist?(plist_path) && File.exist?(info_path)
  gs = Xcodeproj::Plist.read_from_path(plist_path)
  rev = gs['REVERSED_CLIENT_ID']
  if rev && !rev.to_s.strip.empty?
    info = Xcodeproj::Plist.read_from_path(info_path)
    url_types = Array(info['CFBundleURLTypes'])
    exists = url_types.any? { |u| Array(u['CFBundleURLSchemes']).include?(rev) }
    unless exists
      url_types << {
        'CFBundleTypeRole' => 'Editor',
        'CFBundleURLSchemes' => [rev]
      }
      info['CFBundleURLTypes'] = url_types
      Xcodeproj::Plist.write_to_path(info, info_path)
      puts "[configure_native] Added REVERSED_CLIENT_ID URL scheme: #{rev}"
    end
  end
  # Also register custom deep link scheme goldpulselive://
  info = Xcodeproj::Plist.read_from_path(info_path)
  url_types = Array(info['CFBundleURLTypes'])
  unless url_types.any? { |u| Array(u['CFBundleURLSchemes']).include?('goldpulselive') }
    url_types << {
      'CFBundleTypeRole' => 'Editor',
      'CFBundleURLName' => 'com.goldpulselive.live',
      'CFBundleURLSchemes' => ['goldpulselive']
    }
    info['CFBundleURLTypes'] = url_types
    Xcodeproj::Plist.write_to_path(info, info_path)
    puts '[configure_native] Added goldpulselive:// URL scheme'
  end
end

project.save
puts '[configure_native] Saved project cleanly.'
