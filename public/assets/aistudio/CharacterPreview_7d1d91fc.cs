using UnityEngine;
using UnityEngine.EventSystems;

// Put this on a full-screen UI Image (alpha 0, Raycast Target on).
public class CharacterPreview : MonoBehaviour, IDragHandler, IPointerClickHandler
{
    [SerializeField] Transform hero;          // your character in the scene
    [SerializeField] Animator animator;       // the character's Animator
    [SerializeField] float dragSpeed = 0.3f;  // degrees per pixel
    [SerializeField] float idleSpin = 12f;    // degrees per second
    [SerializeField] float spinDelay = 3f;    // seconds after touching

    float lastTouch = -100f;

    void Update()
    {
        if (Time.unscaledTime - lastTouch > spinDelay)
            hero.Rotate(0f, idleSpin * Time.unscaledDeltaTime, 0f, Space.World);
    }

    public void OnDrag(PointerEventData e)
    {
        lastTouch = Time.unscaledTime;
        hero.Rotate(0f, -e.delta.x * dragSpeed, 0f, Space.World);
    }

    public void OnPointerClick(PointerEventData e)
    {
        if (e.dragging) return;
        lastTouch = Time.unscaledTime;
        animator.SetTrigger("Victory");
    }
}
