import * as THREE from "three";
import * as pdfjsLib from "pdfjs-dist";

if (typeof window !== "undefined") {
  // Helper to proxy light instances and auto-scale intensity by Math.PI
  const createLightProxy = (lightInstance: any) => {
    return new Proxy(lightInstance, {
      set(target, prop, value, receiver) {
        if (prop === "intensity" && typeof value === "number") {
          return Reflect.set(target, prop, value * Math.PI, receiver);
        }
        return Reflect.set(target, prop, value, receiver);
      }
    });
  };

  const AmbientLightProxy = new Proxy(THREE.AmbientLight, {
    construct(target, args) {
      const color = args[0];
      const intensity = args[1] !== undefined ? args[1] * Math.PI : Math.PI;
      const instance = new target(color, intensity);
      return createLightProxy(instance);
    }
  });

  const DirectionalLightProxy = new Proxy(THREE.DirectionalLight, {
    construct(target, args) {
      const color = args[0];
      const intensity = args[1] !== undefined ? args[1] * Math.PI : Math.PI;
      const instance = new target(color, intensity);
      return createLightProxy(instance);
    }
  });

  const threeExtraProps: Record<string | symbol, unknown> = {
    AmbientLight: AmbientLightProxy,
    DirectionalLight: DirectionalLightProxy,
  };

  const threeProxy = new Proxy(THREE, {
    get(target, prop) {
      if (prop in threeExtraProps) {
        return threeExtraProps[prop];
      }
      return (target as any)[prop];
    },
    set(target, prop, value) {
      threeExtraProps[prop] = value;
      Reflect.set(target, prop, value);
      return true;
    },
    has(target, prop) {
      return prop in threeExtraProps || prop in target;
    }
  });
  (window as any).THREE = threeProxy;

  const pdfjsExtraProps: Record<string | symbol, unknown> = {};
  const pdfjsLibProxy = new Proxy(pdfjsLib, {
    get(target, prop) {
      if (prop in pdfjsExtraProps) {
        return pdfjsExtraProps[prop];
      }
      return (target as any)[prop];
    },
    set(target, prop, value) {
      pdfjsExtraProps[prop] = value;
      Reflect.set(target, prop, value);
      return true;
    },
    has(target, prop) {
      return prop in pdfjsExtraProps || prop in target;
    }
  });
  (window as any).pdfjsLib = pdfjsLibProxy;
}
